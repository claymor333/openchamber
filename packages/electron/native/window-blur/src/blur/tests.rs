use std::{
    cell::Cell,
    os::fd::OwnedFd,
    rc::Rc,
    sync::{Arc, Mutex, PoisonError, mpsc},
    thread,
};

use wl_proxy::{
    client::ClientHandler,
    object::{ConcreteObject, Object, ObjectCoreApi, ObjectRcUtils, ObjectUtils},
    protocols::{
        ext_background_effect_v1::ext_background_effect_surface_v1::ExtBackgroundEffectSurfaceV1Handler,
        wayland::{
            wl_callback::{WlCallback, WlCallbackHandler},
            wl_compositor::WlCompositorHandler,
            wl_region::{WlRegion, WlRegionHandler},
            wl_surface::WlSurfaceHandler,
        },
    },
    state::State,
};

use super::*;
use crate::BASELINE;

type Size = (i32, i32);
#[derive(Clone, Copy, Debug, Default, PartialEq)]
struct Regions {
    blur: Option<Size>,
    opaque: Option<Size>,
}
/// What the compositor applied with the window's last commit.
type Applied = Arc<Mutex<Regions>>;

struct Compositor {
    pending: Cell<Regions>,
    applied: Applied,
}
struct Globals(Rc<Compositor>);
struct Surfaces(Rc<Compositor>);
struct Region(Size);

fn size(region: Option<&Rc<WlRegion>>) -> Option<Size> {
    region.map(|region| region.get_handler_ref::<Region>().0)
}

struct EndWithClient(Rc<State>);
struct Done(Rc<Cell<bool>>);

impl ClientHandler for EndWithClient {
    fn disconnected(self: Box<Self>) {
        self.0.destroy();
    }
}

impl WlDisplayHandler for Globals {
    fn handle_get_registry(&mut self, _slf: &Rc<WlDisplay>, registry: &Rc<WlRegistry>) {
        registry.set_handler(Globals(self.0.clone()));
        registry.send_global(1, WlCompositor::INTERFACE, 6);
        registry.send_global(2, ExtBackgroundEffectManagerV1::INTERFACE, 1);
        registry.send_global(3, XdgWmBase::INTERFACE, 6);
    }

    fn handle_sync(&mut self, _slf: &Rc<WlDisplay>, callback: &Rc<WlCallback>) {
        callback.send_done(0);
        callback.delete_id();
    }
}

impl WlRegistryHandler for Globals {
    fn handle_bind(&mut self, _slf: &Rc<WlRegistry>, _name: u32, id: Rc<dyn Object>) {
        let handler = Surfaces(self.0.clone());
        match id.interface() {
            WlCompositor::INTERFACE => id.downcast::<WlCompositor>().set_handler(handler),
            ExtBackgroundEffectManagerV1::INTERFACE => {
                id.downcast::<ExtBackgroundEffectManagerV1>().set_handler(handler);
            }
            _ => {}
        }
    }
}

impl WlCompositorHandler for Surfaces {
    fn handle_create_surface(&mut self, _slf: &Rc<WlCompositor>, id: &Rc<WlSurface>) {
        id.set_handler(Surfaces(self.0.clone()));
    }

    fn handle_create_region(&mut self, _slf: &Rc<WlCompositor>, id: &Rc<WlRegion>) {
        id.set_handler(Region((0, 0)));
    }
}

impl WlRegionHandler for Region {
    fn handle_add(&mut self, _slf: &Rc<WlRegion>, _x: i32, _y: i32, width: i32, height: i32) {
        self.0 = (width, height);
    }
}

impl ExtBackgroundEffectManagerV1Handler for Surfaces {
    fn handle_get_background_effect(
        &mut self,
        _slf: &Rc<ExtBackgroundEffectManagerV1>,
        id: &Rc<ExtBackgroundEffectSurfaceV1>,
        _surface: &Rc<WlSurface>,
    ) {
        id.set_handler(Surfaces(self.0.clone()));
    }
}

impl ExtBackgroundEffectSurfaceV1Handler for Surfaces {
    fn handle_set_blur_region(&mut self, _slf: &Rc<ExtBackgroundEffectSurfaceV1>, region: Option<&Rc<WlRegion>>) {
        self.0.pending.set(Regions { blur: size(region), ..self.0.pending.get() });
    }
}

impl WlSurfaceHandler for Surfaces {
    fn handle_commit(&mut self, _slf: &Rc<WlSurface>) {
        *self.0.applied.lock().unwrap() = self.0.pending.get();
    }

    fn handle_set_opaque_region(&mut self, _slf: &Rc<WlSurface>, region: Option<&Rc<WlRegion>>) {
        self.0.pending.set(Regions { opaque: size(region), ..self.0.pending.get() });
    }
}

impl WlCallbackHandler for Done {
    fn handle_done(&mut self, _slf: &Rc<WlCallback>, _data: u32) {
        self.0.set(true);
    }
}

/// Runs one side of the connection on its own thread and returns the socket for its client.
fn serve(build: impl FnOnce() -> Rc<State> + Send + 'static, attach: impl FnOnce(&Rc<WlDisplay>) + Send + 'static) -> OwnedFd {
    let (send, receive) = mpsc::channel();
    thread::spawn(move || {
        let state = build();
        let (client, socket) = state.connect().unwrap();
        client.set_handler(EndWithClient(state.clone()));
        attach(client.display());
        send.send(socket).unwrap();
        while state.is_not_destroyed() {
            let _ = state.dispatch_blocking();
        }
    });
    receive.recv().unwrap()
}

fn round_trip(app: &Rc<State>) {
    let done = Rc::new(Cell::new(false));
    app.display().new_send_sync().set_handler(Done(done.clone()));
    while !done.get() {
        app.dispatch_blocking().unwrap();
    }
}

struct App {
    state: Rc<State>,
    applied: Applied,
    compositor: Rc<WlCompositor>,
    shell: Rc<XdgWmBase>,
    surface: Rc<WlSurface>,
}

impl App {
    fn connect() -> App {
        let applied = Applied::default();
        let compositor = serve(
            || {
                let state = State::builder(BASELINE).without_server().build().unwrap();
                state.set_default_forward_to_server(false);
                state
            },
            {
                let applied = applied.clone();
                move |display| display.set_handler(Globals(Rc::new(Compositor { pending: Cell::default(), applied })))
            },
        );
        let helper = serve(
            move || State::builder(BASELINE).with_server_fd(&Rc::new(compositor)).build().unwrap(),
            |display| display.set_handler(Display::default()),
        );

        let state = State::builder(BASELINE).with_server_fd(&Rc::new(helper)).build().unwrap();
        state.set_default_forward_to_client(false);
        let registry = state.display().new_send_get_registry();
        round_trip(&state);
        let compositor = state.create_object::<WlCompositor>(6);
        registry.send_bind(1, compositor.clone());
        let shell = state.create_object::<XdgWmBase>(6);
        registry.send_bind(3, shell.clone());
        let surface = compositor.new_send_create_surface();
        App { state, applied, compositor, shell, surface }
    }

    fn commit(&self) -> Regions {
        self.surface.send_commit();
        round_trip(&self.state);
        *self.applied.lock().unwrap()
    }

    fn declare_opaque(&self, width: i32, height: i32) {
        let region = self.compositor.new_send_create_region();
        region.send_add(0, 0, width, height);
        self.surface.send_set_opaque_region(Some(&region));
        region.send_destroy();
    }
}

fn change(blur: bool, solid: bool) {
    BLUR.store(blur, Relaxed);
    SOLID.store(solid, Relaxed);
}

/// The setting belongs to the whole process, and tests run side by side.
static SETTING: Mutex<()> = Mutex::new(());

#[test]
fn open_windows_follow_the_setting_with_their_next_commit() {
    let _setting = SETTING.lock().unwrap_or_else(PoisonError::into_inner);
    let app = App::connect();
    let window = app.shell.new_send_get_xdg_surface(&app.surface);
    let toplevel = window.new_send_get_toplevel();
    change(true, false);
    let blurred = |size| Regions { blur: Some(size), opaque: None };
    let solid = |size| Regions { blur: None, opaque: Some(size) };
    let clear = Regions::default();

    window.send_set_window_geometry(0, 0, 800, 600);
    assert_eq!(app.commit(), blurred((800, 600)));

    change(false, true);
    assert_eq!(app.commit(), solid((800, 600)));
    window.send_set_window_geometry(0, 0, 900, 700);
    app.surface.send_set_opaque_region(None);
    assert_eq!(app.commit(), solid((900, 700)), "resized while off");

    change(true, false);
    assert_eq!(app.commit(), blurred((900, 700)));
    change(false, false);
    assert_eq!(app.commit(), clear);

    change(true, false);
    window.send_set_window_geometry(10, 10, 900, 700);
    assert_eq!(app.commit(), clear, "a window with its own shadow gets no blur");

    window.send_set_window_geometry(0, 0, 900, 700);
    change(false, true);
    assert_eq!(app.commit(), solid((900, 700)));
    toplevel.send_destroy();
    window.send_destroy();
    change(true, false);
    let window = app.shell.new_send_get_xdg_surface(&app.surface);
    window.new_send_get_toplevel();
    window.send_set_window_geometry(0, 0, 900, 700);
    assert_eq!(app.commit(), blurred((900, 700)), "hidden while off, shown while on");
}

#[test]
fn a_window_that_declares_its_own_opaque_region_keeps_it() {
    let _setting = SETTING.lock().unwrap_or_else(PoisonError::into_inner);
    let app = App::connect();
    let window = app.shell.new_send_get_xdg_surface(&app.surface);
    window.new_send_get_toplevel();
    let own = Some((790, 590));
    change(true, false);
    window.send_set_window_geometry(10, 10, 800, 600);
    app.declare_opaque(790, 590);
    assert_eq!(app.commit(), Regions { blur: None, opaque: own });

    change(false, true);
    window.send_set_window_geometry(0, 0, 800, 600);
    assert_eq!(app.commit().opaque, own, "maximized while off");
    app.declare_opaque(780, 580);
    assert_eq!(app.commit().opaque, Some((780, 580)), "changed while maximized");
    app.declare_opaque(790, 590);
    window.send_set_window_geometry(10, 10, 800, 600);
    assert_eq!(app.commit().opaque, own, "restored");

    window.send_set_window_geometry(0, 0, 800, 600);
    change(true, false);
    assert_eq!(app.commit().opaque, own, "maximized while on again");

    change(false, true);
    app.surface.send_set_opaque_region(None);
    assert_eq!(app.commit().opaque, Some((800, 600)), "no longer declared by the app");
    change(true, false);
    assert_eq!(app.commit().opaque, None);
}
