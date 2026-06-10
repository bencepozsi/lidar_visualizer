export function quat_to_euler(qw, qx, qy, qz) {
    const roll = Math.atan2(2*(qw*qx + qy*qz), 1-2*(qx**2 + qy**2));
    const pitch = -Math.PI/2 + 2*Math.atan2(Math.sqrt(1 + 2*(qw*qy - qx*qz)), Math.sqrt(1 - 2*(qw*qy - qx*qz)));
    const yaw = Math.atan2(2*(qw*qz + qx*qy), 1 - 2*(qy**2 + qz**2));

    return [roll, pitch, yaw];
}

export function rad_to_deg(radians) {
    return radians * (180/Math.PI);
}