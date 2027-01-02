//! Forwards the app's connection unchanged and adds a blur region to each
//! window that draws no shadow of its own.

use std::{
    cell::RefCell,
    rc::Rc,
    sync::atomic::{AtomicBool, Ordering::Relaxed},
};

use wl_proxy::{
    object::{ConcreteObject, Object, ObjectCoreApi, ObjectRcUtils},
    protocols::{
        ObjectInterface,
        ext_background_effect_v1::{
            ext_background_effect_manager_v1::{
                ExtBackgroundEffectManagerV1, ExtBackgroundEffectManagerV1Capability,
                ExtBackgroundEffectManagerV1Handler,
            },
            ext_background_effect_surface_v1::ExtBackgroundEffectSurfaceV1,
        },
        wayland::{
            wl_compositor::WlCompositor,
            wl_display::{WlDisplay, WlDisplayHandler},
            wl_region::WlRegion,
            wl_registry::{WlRegistry, WlRegistryHandler},
            wl_surface::{WlSurface, WlSurfaceHandler},
        },
        xdg_shell::{
            xdg_surface::{XdgSurface, XdgSurfaceHandler},
            xdg_toplevel::XdgToplevel,
            xdg_wm_base::{XdgWmBase, XdgWmBaseHandler},
        },
    },
};

/// Whether the app wants its windows blurred right now. Each window follows
/// with its next commit, the only moment the compositor applies a region.
pub static BLUR: AtomicBool = AtomicBool::new(true);
/// Whether every page covers its window completely. The app cannot say so
/// itself: its windows keep the alpha channel they were opened with.
pub static SOLID: AtomicBool = AtomicBool::new(false);

/// Objects the proxy binds for itself; the app never learns about them.
#[derive(Default)]
struct OwnGlobals {
    manager: Option<Rc<ExtBackgroundEffectManagerV1>>,
    compositor: Option<Rc<WlCompositor>>,
}
type Shared = Rc<RefCell<OwnGlobals>>;

#[derive(Default)]
pub struct Display {
    own: Option<Shared>,
}
struct OwnRegistry(Shared);
struct Manager;
struct AppRegistry(Shared);
struct WmBase(Shared);
struct Window {
    surface: Rc<WlSurface>,
    blur: Rc<RefCell<Blur>>,
}
struct Content(Rc<RefCell<Blur>>);
struct Blur {
    own: Shared,
    effect: Option<Rc<ExtBackgroundEffectSurfaceV1>>,
    size: Option<(i32, i32)>,
    blurred: Option<(i32, i32)>,
    opaque: Option<(i32, i32)>,
    declares_opaque: bool,
}

impl Blur {
    fn update(&mut self, surface: &WlSurface) {
        let Some(effect) = &self.effect else { return };
        let blurred = self.size.filter(|_| BLUR.load(Relaxed));
        if self.blurred != blurred {
            self.blurred = blurred;
            self.with_region(blurred, |region| effect.send_set_blur_region(region));
        }
        let opaque = self.size.filter(|_| SOLID.load(Relaxed) && !self.declares_opaque);
        if self.opaque != opaque {
            self.opaque = opaque;
            self.with_region(opaque, |region| surface.send_set_opaque_region(region));
        }
    }

    fn with_region(&self, size: Option<(i32, i32)>, send: impl FnOnce(Option<&Rc<WlRegion>>)) {
        let own = self.own.borrow();
        let region = size.zip(own.compositor.as_ref()).map(|((width, height), compositor)| {
            let region = compositor.new_send_create_region();
            region.send_add(0, 0, width, height);
            region
        });
        send(region.as_ref());
        if let Some(region) = region {
            region.send_destroy();
        }
    }
}

impl WlDisplayHandler for Display {
    fn handle_get_registry(&mut self, slf: &Rc<WlDisplay>, registry: &Rc<WlRegistry>) {
        let own = self.own.get_or_insert_with(|| {
            let shared = Shared::default();
            let registry = slf.create_child::<WlRegistry>();
            registry.set_handler(OwnRegistry(shared.clone()));
            slf.send_get_registry(&registry);
            shared
        });
        registry.set_handler(AppRegistry(own.clone()));
        slf.send_get_registry(registry);
    }
}

impl WlRegistryHandler for OwnRegistry {
    fn handle_global(&mut self, slf: &Rc<WlRegistry>, name: u32, interface: ObjectInterface, _version: u32) {
        match interface {
            ExtBackgroundEffectManagerV1::INTERFACE => {
                let manager = slf.state().create_object::<ExtBackgroundEffectManagerV1>(1);
                manager.set_handler(Manager);
                slf.send_bind(name, manager.clone());
                self.0.borrow_mut().manager = Some(manager);
            }
            WlCompositor::INTERFACE => {
                let compositor = slf.state().create_object::<WlCompositor>(1);
                slf.send_bind(name, compositor.clone());
                self.0.borrow_mut().compositor = Some(compositor);
            }
            _ => {}
        }
    }

    fn handle_global_remove(&mut self, _slf: &Rc<WlRegistry>, _name: u32) {}
}

impl ExtBackgroundEffectManagerV1Handler for Manager {
    // A compositor that stops blurring ignores the regions.
    fn handle_capabilities(&mut self, _slf: &Rc<ExtBackgroundEffectManagerV1>, _flags: ExtBackgroundEffectManagerV1Capability) {}
}

impl WlRegistryHandler for AppRegistry {
    fn handle_bind(&mut self, slf: &Rc<WlRegistry>, name: u32, id: Rc<dyn Object>) {
        if id.interface() == XdgWmBase::INTERFACE {
            id.downcast::<XdgWmBase>().set_handler(WmBase(self.0.clone()));
        }
        slf.send_bind(name, id);
    }
}

impl XdgWmBaseHandler for WmBase {
    fn handle_get_xdg_surface(&mut self, slf: &Rc<XdgWmBase>, id: &Rc<XdgSurface>, surface: &Rc<WlSurface>) {
        let blur = Rc::new(RefCell::new(Blur {
            own: self.0.clone(),
            effect: None,
            size: None,
            blurred: None,
            opaque: None,
            declares_opaque: false,
        }));
        surface.set_handler(Content(blur.clone()));
        id.set_handler(Window { surface: surface.clone(), blur });
        slf.send_get_xdg_surface(id, surface);
    }
}

impl XdgSurfaceHandler for Window {
    fn handle_get_toplevel(&mut self, slf: &Rc<XdgSurface>, id: &Rc<XdgToplevel>) {
        slf.send_get_toplevel(id);
        let mut blur = self.blur.borrow_mut();
        let manager = blur.own.borrow().manager.clone();
        blur.effect = manager.map(|manager| manager.new_send_get_background_effect(&self.surface));
    }

    fn handle_set_window_geometry(&mut self, slf: &Rc<XdgSurface>, x: i32, y: i32, width: i32, height: i32) {
        slf.send_set_window_geometry(x, y, width, height);
        // An offset means the app draws a shadow around the window. Those
        // windows (Mini Chat, native dialogs) are opaque.
        self.blur.borrow_mut().size = (x == 0 && y == 0).then_some((width, height));
    }

    fn handle_destroy(&mut self, slf: &Rc<XdgSurface>) {
        let mut blur = self.blur.borrow_mut();
        if let Some(effect) = blur.effect.take() {
            effect.send_destroy();
        }
        // The surface can become a window again after the setting has changed.
        if blur.opaque.take().is_some() {
            self.surface.send_set_opaque_region(None);
        }
        slf.send_destroy();
    }
}

impl WlSurfaceHandler for Content {
    fn handle_commit(&mut self, slf: &Rc<WlSurface>) {
        self.0.borrow_mut().update(slf);
        slf.send_commit();
    }

    fn handle_set_opaque_region(&mut self, slf: &Rc<WlSurface>, region: Option<&Rc<WlRegion>>) {
        // The app's region replaces the one added here. A window that has its
        // own, such as Mini Chat, needs none added.
        let mut blur = self.0.borrow_mut();
        blur.opaque = None;
        blur.declares_opaque = region.is_some();
        slf.send_set_opaque_region(region);
    }
}

#[cfg(test)]
mod tests;
