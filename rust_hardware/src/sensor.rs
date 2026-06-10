use std::time::{Instant, Duration};
use std::sync::Arc;
use std::sync::atomic::{AtomicBool, Ordering};
use nalgebra::{Unit, UnitQuaternion, Vector3};
use websocket::{OwnedMessage};
use std::io::{self, BufRead, BufReader};

use crate::dto::serial::SerialMessage;
use crate::driver::util::{GlassesEvent, connect_glasses};
use crate::dto::glass::{GlassData};
use crate::dto::quaternion::Quaternion;
use crate::util::ClientList;

pub fn run_glasses_loop(clients: ClientList, running: Arc<AtomicBool>) -> Result<(), Box<dyn std::error::Error>> {
    let mut glasses = connect_glasses()?;
    println!("Connected to glasses: {}", glasses.name());

    let mut orientation: Unit<nalgebra::Quaternion<f32>> = UnitQuaternion::identity();
    let mut calibrated = false;
    let mut calibration_samples = Vec::new();
    let mut gyro_bias = Vector3::zeros();
    let mut accel_bias = Vector3::zeros();
    const CALIBRATION_SAMPLES: usize = 1000;

    let mut last_update = Instant::now();
    let alpha = 0.98;
    let beta = 1.0 - alpha;

    while running.load(Ordering::SeqCst) {
        if let Ok(event) = glasses.read_event() {
            match event {
                GlassesEvent::KeyPress(key) => {
                    let data = GlassData::Keypress(key);

                    let json_string = serde_json::to_string(&data).unwrap();
                    let message = OwnedMessage::Text(json_string);

                    let mut active_clients = clients.lock().unwrap();
                    active_clients.retain_mut(|client| {
                        client.send_message(&message).is_ok()
                    });
                },
                GlassesEvent::AccGyro { accelerometer, gyroscope, .. } => {
                    let delta_time = last_update.elapsed().as_secs_f32();
                    last_update = Instant::now();

                    if !calibrated {
                        calibration_samples.push((accelerometer, gyroscope));

                        if calibration_samples.len() >= CALIBRATION_SAMPLES {
                            let (acc_sum, gyro_sum) = calibration_samples.iter().fold(
                                (Vector3::zeros(), Vector3::zeros()),
                                |(acc, gyro), (a, g)| (acc + a, gyro + g),
                            );

                            accel_bias = acc_sum / CALIBRATION_SAMPLES as f32;
                            gyro_bias = gyro_sum / CALIBRATION_SAMPLES as f32;
                            accel_bias.z -= 9.81;

                            calibrated = true;
                            println!("Calibration complete. Biases - Accel: {:?}, Gyro: {:?}", accel_bias, gyro_bias);
                        }
                        continue;
                    }

                    let corrected_acc = accelerometer - accel_bias;
                    let corrected_gyro = gyroscope - gyro_bias;

                    let gyro_vec = corrected_gyro * delta_time;
                    let gyro_angle = gyro_vec.norm();

                    if gyro_angle > 0.0 {
                        let gyro_axis = Unit::new_normalize(gyro_vec);
                        let delta_q = UnitQuaternion::from_axis_angle(&gyro_axis, gyro_angle);
                        orientation = orientation * delta_q;
                    }

                    if corrected_acc.norm() > 9.5 && corrected_acc.norm() < 10.5 {
                        let normalized_acc = corrected_acc.normalize();
                        let current_up = orientation * Vector3::y();
                        let desired_up = -normalized_acc;

                        if let Some(correction) =
                            UnitQuaternion::rotation_between(&current_up, &desired_up)
                        {
                            orientation = orientation.slerp(&(correction * orientation), beta);
                        }
                    }

                    let quat = orientation.coords;

                    let data = GlassData::Imu(Quaternion::from_matrix(quat));

                    let json_string = serde_json::to_string(&data).unwrap();
                    let message = OwnedMessage::Text(json_string);

                    // Send to all active clients and remove disconnected ones
                    let mut active_clients = clients.lock().unwrap();
                    active_clients.retain_mut(|client| {
                        client.send_message(&message).is_ok()
                    });
                }
                _ => {}
            }
        }
    }

    println!("Glasse loop exited normally.");

    Ok(())
}

pub fn run_serial_loop(clients: ClientList, running: Arc<AtomicBool>, imu_port: String, baud_rate: u32) -> Result<(), Box<dyn std::error::Error>> {

    println!("Opening {} at {} baud...", imu_port, baud_rate);

    let port = serialport::new(imu_port, baud_rate)
        .timeout(Duration::from_millis(10)) // Short timeout for non-blocking feel
        .open()
        .expect("Failed to open serial port. Make sure the port exists and isn't used by another program.");
    
    println!("Listening for data...");

    let mut reader = BufReader::new(port);
    let mut line = String::new();

    while running.load(Ordering::SeqCst) {
        match reader.read_line(&mut line) {
            Ok(0) => {
                // 0 bytes read means the port was disconnected
                println!("Serial port disconnected.");
                break;
            }
            Ok(_) => {
                let trimmed = line.trim();
                let parts: Vec<&str> = trimmed.split(' ').collect();

                if parts.len() == 8 {
                    let sensor_id = parts[1].to_string(); 
                    let sensor_value = parts[4..].join(" "); // Joins the remaining parts back into a string

                    let serial_message = SerialMessage {
                        msg_type: "imu".to_string(),
                        sensor: sensor_id,
                        value: sensor_value,
                    };
                    
                    if let Ok(json_string) = serde_json::to_string(&serial_message) {
                        let message = OwnedMessage::Text(json_string);

                        let mut active_clients = clients.lock().unwrap();
                        active_clients.retain_mut(|client| {
                            client.send_message(&message).is_ok()
                        });
                    }
                }
                line.clear();
            }
            Err(ref e) if e.kind() == io::ErrorKind::TimedOut => {
                continue;
            }
            Err(e) => {
                eprintln!("Error reading from port: {:?}", e);
                break;
            }
        }
    }

    println!("Serial loop exited normally.");
    Ok(())
}