use std::net::TcpStream;
use std::sync::{Arc, Mutex};
use websocket::sender::Writer;

pub type ClientList = Arc<Mutex<Vec<Writer<TcpStream>>>>;