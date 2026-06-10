use std::sync::Arc;
use std::thread;
use websocket::sync::{Server, Client};
use websocket::{OwnedMessage};
use std::net::TcpStream;

use crate::util::ClientList;

const SERVER_ADDRESS: &'static str = "127.0.0.1:8001";

pub fn start_websocket_server(glasses_clients: ClientList, serial_clients: ClientList) {
    thread::spawn(move || {
        let server = Server::bind(SERVER_ADDRESS).unwrap();
        println!("WebSocket server listening on ws://{}", SERVER_ADDRESS);

        for connection in server.filter_map(Result::ok) {
            let full_path = connection.request.subject.1.to_string();
            let base_path = full_path.split('?').next().unwrap_or("");

            match base_path {
                "/glasses" => {
                    let client = connection.accept().unwrap();
                    let clients_clone = Arc::clone(&glasses_clients);
                    thread::spawn(move || handle_client(clients_clone, client));
                }
                "/serial" => {
                    let client = connection.accept().unwrap();
                    let clients_clone = Arc::clone(&serial_clients);
                    thread::spawn(move || handle_client(clients_clone, client));
                }
                _ => {
                    println!("Rejected connection on unknown path: {}", full_path);
                    connection.reject().unwrap();
                }
            }
        }
    });
}

fn handle_client(clients: ClientList, client: Client<TcpStream>) {
    let (mut receiver, sender) = client.split().unwrap();
    clients.lock().unwrap().push(sender);

    thread::spawn(move || {
        for message in receiver.incoming_messages() {
            if let Ok(OwnedMessage::Close(_)) = message {
                break;
            }
        }
    });
}