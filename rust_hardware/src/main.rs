use std::sync::{Arc, Mutex};
use std::sync::atomic::{AtomicBool, Ordering};
use std::thread;
use std::env;
use dotenvy::dotenv;

mod sensor;
mod ws;
mod util;
mod driver;
mod dto;

use crate::util::ClientList;
use crate::ws::start_websocket_server;
use crate::sensor::{run_glasses_loop, run_serial_loop};

fn main() -> Result<(), Box<dyn std::error::Error>> {
    let running = Arc::new(AtomicBool::new(true));
    let running_clone = Arc::clone(&running);

    ctrlc::set_handler(move || {
        println!("\nCtrl+C detected! Initiating graceful shutdown...");
        running_clone.store(false, Ordering::SeqCst);
    })
    .expect("Error setting Ctrl-C handler");

    let glasses_clients: ClientList = Arc::new(Mutex::new(Vec::new()));
    let serial_clients: ClientList = Arc::new(Mutex::new(Vec::new()));

    if dotenv().is_ok() {
        println!("Loaded .env configurations");
    }

    let imu_port = env::var("IMU_PORT").unwrap_or_else(|_| "COM3".to_string());
    let baud_rate_str = env::var("BAUD_RATE").unwrap_or_else(|_| "115200".to_string());
    let baud_rate: u32 = baud_rate_str.parse::<u32>().unwrap_or(115200);

    start_websocket_server(Arc::clone(&glasses_clients), Arc::clone(&serial_clients));
    let serial_running = Arc::clone(&running);
    let serial_thread = thread::spawn(move || {
        if let Err(e) = run_serial_loop(serial_clients, serial_running, imu_port, baud_rate) {
            eprintln!("Serial loop error: {}", e);
        }
    });

    run_glasses_loop(glasses_clients, running)?;
    serial_thread.join().unwrap();

    println!("Main thread finished. Shutting down safely.");
    
    Ok(())
}