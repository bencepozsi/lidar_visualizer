# Prototype for deep sea diving vision with LiDAR
This project meant to create a visualization for real time vision for divers under water. This is a prototype which represents the possibilities to this.

## Pre-Requirements
### Windows
Windows can't handle the serial port which serves the data from the IMUs. In device manager manual installation of a Silicon Labs driver is needed: [CP210x USB to UART Bridge VCP Driver](https://www.silabs.com/software-and-tools/usb-to-uart-bridge-vcp-drivers)
- Here go to the downloads tab
- Then download the zip for the universal driver
- This then needs to be installed manually in the device manager for the unknown USB device

### Linux
Most of linux distributions can handle serial port data, and doesn't require any preparation.

### Universal
- Python 3
- NPM package manager
- Rust, cargo

## Initiate the project
Because the project contains multiple programming languages and layers, the first initialization and project start has been automated with npm. After cloning the repository, a python virtual environment with the dependencies and javascript packages with npm are needed to be created and downloaded. To automatically do this run the following command: `npm run setup`

## Start the project
After the first setup is completed and the requirements are met, plug in all the hardware to the laptop:
- Rokid Air Pro AR prototype glasses
- LiDAR sensor
- Serial port with the IMU sensors

If these are connected, check the port name for the LiDAR and IMUs in the operating system. (In Windows you should use the device manager) The port names should be written in a .env file, which can be created based on .env.example.

## User Interface
The project creates a frontend interface for the visualization based on web technologies. This can be reached with a browser that can utilize the computer's graphics card through enabled hardware acceleration. The page can be reached on this address: [http://127.0.0.1:8000/](http://127.0.0.1:8000/)

Two pages are available in the project:

1. A debug page: [http://127.0.0.1:8000/](http://127.0.0.1:8000/)
- Here you can see the IMU sensory data in charts
- LiDAR measurement

![Plots and readings of the IMUs data](documentation/real_time_feed_1.png)
<center><img src="./documentation/real_time_feed_2.png" width="400"></center>

2. The visualization page: [http://127.0.0.1:8000/3d](http://127.0.0.1:8000/3d)
- With the AR glasses you can rotate the head and look at the point cloud
- By moving the arm and hand you can measure the surrounding terrain with the LiDAR sensor and the new measurements are presented in the web interface

<center><img src="./documentation/3d_feed.png" width="550"></center>

## Development notes

### Sensors used
- URG-04LX-UG01 LiDAR sensor
- One serial port with 4 IMU sensors attached
- Rokid Air Pro (RA102) AR glasses

The serial port IMUs' data can be read out of the device with baud rate of 115200. These gives back the four sensors' rotation in quaternion. The example of the received data:

***
(S) #0 0 230 0.273071 0.784973 0.507935 -0.226318\
(S) #1 1 234 0.981079 0.021057 0.034546 0.189270\
(S) #2 1 215 0.450928 -0.471375 -0.710999 -0.262573\
(S) #3 0 85 0.708008 -0.015381 0.284302 -0.646240
***

A documentation for the LiDAR sensor's commands: [https://tribotix.com/wp-content/uploads/2018/04/Communication-Protocol-Specification-For-SCIP2.0-Standard.pdf](https://tribotix.com/wp-content/uploads/2018/04/Communication-Protocol-Specification-For-SCIP2.0-Standard.pdf)

## Layers of the project
### Rust backend
- The glasses calibration and rotation data processed here and sent on websocket
- The IMUs data is collected and sent forward to the client in websocket

### Python server
- With FastAPI, the client files are hosted here
- The LiDAR sensory measurement are sent from here on websocket

### Client
- For the index debug page, chart.js is used
- For the 3D page, three.js is used