import { clear_canvas, print_dots, radarCanvas } from './lidar_canvas.js';
import {quat_to_euler, rad_to_deg} from '../utils/quatmath.js'

const imusAddress = "ws://127.0.0.1:8001/serial";
const lidarAddress = "ws://127.0.0.1:8000/lidar";
const sensors = {'print': {}, 'chart': {}};
const quaternions = {};

const dashboard = document.getElementById('dashboard');
const stopstart = document.getElementById('stopstart');

let running = false;
let imusSocket = null;
let lidarSocket = null;

function initiate() {
    for (let i=0; i<=3; i++) {
        let sensor = '#' + i
        quaternions[sensor] = [];
        const card = document.createElement('div');
        card.className = 'card';
        card.innerHTML = `<div class="sensor-id">${sensor}</div>
        <div id="${sensor}" class="data"></div>
        <canvas id="${sensor}-chart"></canvas>`;
        dashboard.appendChild(card);
        sensors['print'][sensor] = document.getElementById(sensor);
        quaternions[sensor].w = [];
        quaternions[sensor].x = [];
        quaternions[sensor].y = [];
        quaternions[sensor].z = [];

        const chart = document.getElementById(`${sensor}-chart`);
        const chartInstance = new Chart(chart, {
            type: 'line',
            data: {
            labels: ['time'],
            datasets: [
                {
                    label: 'w',
                    data: quaternions[sensor].w,
                    borderWidth: 1
                },
                {
                    label: 'x',
                    data: quaternions[sensor].x,
                    borderWidth: 1
                },
                {
                    label: 'y',
                    data: quaternions[sensor].y,
                    borderWidth: 1
                },
                {
                    label: 'z',
                    data: quaternions[sensor].z,
                    borderWidth: 1
                },
            ]
            },
            options: {
                animation: false,
                scales: {
                    x: { display: false },
                    y: { beginAtZero: false }
                }
            }
        });
        sensors['chart'][sensor] = chartInstance;
    }
}

function process_imu(data) {
    const sensor = data.sensor;
    const split = data.value.split(' ');
    const chartInstance = sensors['chart'][sensor];
    const q = parseFloat(split[0]);
    const x = parseFloat(split[1]);
    const y = parseFloat(split[2]);
    const z = parseFloat(split[3]);

    const now = new Date();
    const timeLabel = now.getHours() + ":" + 
                        now.getMinutes().toString().padStart(2, '0') + ":" + 
                        now.getSeconds().toString().padStart(2, '0');

    sensors['print'][sensor].innerText = data.value;
    const euler_rads = quat_to_euler(q,x,y,z);
    sensors['print'][sensor].innerText += "\nroll: " + rad_to_deg(euler_rads[0]) + " pitch: " + rad_to_deg(euler_rads[1]) + " yaw: " + rad_to_deg(euler_rads[2]);
    quaternions[sensor].w.push(q);
    quaternions[sensor].x.push(x);
    quaternions[sensor].y.push(y);
    quaternions[sensor].z.push(z);
    chartInstance.data.labels.push(timeLabel);

    if (quaternions[sensor].w.length > 100) {
        quaternions[sensor].w.shift();
        quaternions[sensor].x.shift();
        quaternions[sensor].y.shift();
        quaternions[sensor].z.shift();
        chartInstance.data.labels.shift();
    }

    chartInstance.update('none');
}

function process_lidar(data) {
    const ctx = radarCanvas.getContext('2d');
    const points = data.points

    clear_canvas(ctx);
    print_dots(ctx, points);
}

function websocket_process() {
    imusSocket.onmessage = (event) => {
        const data = JSON.parse(event.data);
        process_imu(data);
    }

    lidarSocket.onmessage = (event) => {
        const data = JSON.parse(event.data);
        process_lidar(data);
    }

    imusSocket.onopen = () => console.log("Connected to imus websocket server.");
    lidarSocket.onopen = () => console.log("Connected to lidar websocket server.");
    
    lidarSocket.onclose = () => {
        console.log("Connection to lidar websocket closed.");
    };
    imusSocket.onclose = () => {
        console.log("Connection to imu websocket closed.");
    };
}

function onStopStartClick() {
    if (!running) {
        imusSocket = new WebSocket(imusAddress);
        lidarSocket = new WebSocket(lidarAddress);
        websocket_process();
        
        stopstart.innerText = "Stop";
        running = true;
    } else {
        if (imusSocket || lidarSocket) {
            imusSocket?.close();
            lidarSocket?.close();
            imusSocket = null;
            lidarSocket = null;
        }
        
        stopstart.innerText = "Start";
        running = false;
    }
}

initiate();
stopstart.addEventListener("click", onStopStartClick);
