use std::{
    cell::Cell,
    os::fd::OwnedFd,
    rc::Rc,
    sync::{Arc, Mutex, mpsc},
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

#[test]
fn open_windows_follow_the_setting_with_their_next_commit() {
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

    let app = State::builder(BASELINE).with_server_fd(&Rc::new(helper)).build().unwrap();
    app.set_default_forward_to_client(false);
    let registry = app.display().new_send_get_registry();
    round_trip(&app);
    let compositor = app.create_object::<WlCompositor>(6);
    registry.send_bind(1, compositor.clone());
    let shell = app.create_object::<XdgWmBase>(6);
    registry.send_bind(3, shell.clone());
    let surface = compositor.new_send_create_surface();
    let window = shell.new_send_get_xdg_surface(&surface);
    let toplevel = window.new_send_get_toplevel();
    let after_commit = || {
        surface.send_commit();
        round_trip(&app);
        *applied.lock().unwrap()
    };
    let change = |blur, solid| {
        BLUR.store(blur, Relaxed);
        SOLID.store(solid, Relaxed);
    };
    let blurred = |size| Regions { blur: Some(size), opaque: None };
    let solid = |size| Regions { blur: None, opaque: Some(size) };
    let clear = Regions::default();

    window.send_set_window_geometry(0, 0, 800, 600);
    assert_eq!(after_commit(), blurred((800, 600)));

    change(false, true);
    assert_eq!(after_commit(), solid((800, 600)));
    window.send_set_window_geometry(0, 0, 900, 700);
    surface.send_set_opaque_region(None);
    assert_eq!(after_commit(), solid((900, 700)), "resized while off");

    change(true, false);
    assert_eq!(after_commit(), blurred((900, 700)));
    change(false, false);
    assert_eq!(after_commit(), clear);

    change(true, false);
    window.send_set_window_geometry(10, 10, 900, 700);
    assert_eq!(after_commit(), clear, "a window with its own shadow gets no blur");

    window.send_set_window_geometry(0, 0, 900, 700);
    change(false, true);
    assert_eq!(after_commit(), solid((900, 700)));
    toplevel.send_destroy();
    window.send_destroy();
    change(true, false);
    let window = shell.new_send_get_xdg_surface(&surface);
    window.new_send_get_toplevel();
    window.send_set_window_geometry(0, 0, 900, 700);
    assert_eq!(after_commit(), blurred((900, 700)), "hidden while off, shown while on");
}
