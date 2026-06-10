import { STEP_DEGREE, MIN_DEGREES } from "../utils/constants.js";

export const radarCanvas = document.getElementById('radar');

const WIDTH = radarCanvas.width;
const HEIGHT = radarCanvas.height;
const CENTER_X = WIDTH / 2;
const CENTER_Y = HEIGHT / 2;
const MAX_RANGE_MM = 5000;
const SCALE = WIDTH / (MAX_RANGE_MM * 2); // Scale mm to pixels
const GRID_INTERVAL_MM = 1000; // concentric rings every 1 meter

export function clear_canvas(ctx) {
    // Fill background black
    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, WIDTH, HEIGHT);

    // Draw grid rings (concentric circles)
    ctx.strokeStyle = "#222";
    ctx.lineWidth = 1;
    for (let r = GRID_INTERVAL_MM; r <= MAX_RANGE_MM; r += GRID_INTERVAL_MM) {
        ctx.beginPath();
        ctx.arc(CENTER_X, CENTER_Y, r * SCALE, 0, 2 * Math.PI);
        ctx.stroke();
    }

    // Mark the center (our origin)
    ctx.fillStyle = "#fff"; // White center dot
    ctx.beginPath();
    ctx.arc(CENTER_X, CENTER_Y, 4, 0, 2 * Math.PI);
    ctx.fill();
}

export function print_dots(ctx, points) {
    ctx.fillStyle = "red";
    let current_deg = MIN_DEGREES;

    points.forEach(p => {
        const angle_deg = current_deg;
        current_deg += STEP_DEGREE;
        const angle_rad = (angle_deg * Math.PI / 180) - (Math.PI / 2);
        const dist_mm = p;

        // Polar to Cartesian (r,theta) -> (x,y) in MM
        const x_mm = dist_mm * Math.cos(angle_rad);
        const y_mm = dist_mm * Math.sin(angle_rad);

        // Map to Canvas Coordinates (scale and translate)
        const x_px = CENTER_X + (x_mm * SCALE);
        const y_px = CENTER_Y + (y_mm * SCALE);

        // Draw the point as a 2x2 pixel square
        ctx.fillRect(x_px - 1, y_px - 1, 2, 2);
    });
}