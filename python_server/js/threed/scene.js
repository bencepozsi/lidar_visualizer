import * as THREE from 'three';
import { fadeShaderMaterial } from './fade_shader.js';

export function create_environment(MAX_POINTS, FOREARM_LENGTH, ARM_LENGTH, CAMERA_POSITION, CAMERA_LOOK) {
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera( 75, window.innerWidth / window.innerHeight, 0.01, 1000 );
    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(window.innerWidth, window.innerHeight);

    camera.near = 0.001;
    camera.position.set(CAMERA_POSITION.x, CAMERA_POSITION.y, CAMERA_POSITION.z);
    camera.updateMatrixWorld();

    const cloud = setup_geometry(scene, MAX_POINTS);
    const [shoulder, elbow, wrist] = setup_skeleton(scene, cloud, FOREARM_LENGTH, ARM_LENGTH);

    document.body.appendChild(renderer.domElement);

    return [scene, camera, renderer, cloud, wrist, elbow, shoulder];
}

function setup_geometry(scene, MAX_POINTS) {
    const geometry = new THREE.BufferGeometry();
    const positions = new Float32Array(MAX_POINTS * 3); // * 3 coordinates (x,y,z)
    const timestamps = new Float32Array(MAX_POINTS);

    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('aTimestamp', new THREE.BufferAttribute(timestamps, 1));

    const axesHelper = new THREE.AxesHelper(5); // Red = X, Green = Y, Blue = Z
    scene.add(axesHelper);

    const cloud = new THREE.Points(geometry, fadeShaderMaterial);
    cloud.frustumCulled = false;
    cloud.name = 'pointCloud';

    return cloud;
}

function setup_skeleton(scene, cloud, FOREARM_LENGTH, ARM_LENGTH) {
    const jointMat = new THREE.MeshBasicMaterial({ color: 0xff0000 }); // RED
    const boneMat = new THREE.MeshBasicMaterial({ color: 0x00ffff });

    const shoulderJoint = new THREE.Group();
    shoulderJoint.name = "shoulderJoint";
    scene.add(shoulderJoint);

    const shoulderBall = new THREE.Mesh(new THREE.SphereGeometry(0.02), jointMat)
    shoulderJoint.add(shoulderBall);

    const armBone = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, ARM_LENGTH), boneMat);;
    armBone.position.x = ARM_LENGTH / 2; // Shift so it starts at the shoulder
    armBone.rotation.z = Math.PI / 2; // Rotate to lie on the horizontal x axis
    shoulderJoint.add(armBone);
    
    const elbowJoint = new THREE.Group();
    elbowJoint.name = "elbowJoint";
    elbowJoint.position.x += ARM_LENGTH;
    shoulderJoint.add(elbowJoint);

    const elbowBall = new THREE.Mesh(new THREE.SphereGeometry(0.02), jointMat);
    elbowJoint.add(elbowBall);
    
    const foreArmBone = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, FOREARM_LENGTH), boneMat);
    foreArmBone.position.x = FOREARM_LENGTH / 2;
    foreArmBone.rotation.z = Math.PI / 2;
    elbowJoint.add(foreArmBone);

    const wristJoint = new THREE.Group();
    wristJoint.name = "wristJoint";
    wristJoint.position.x += FOREARM_LENGTH;
    elbowJoint.add(wristJoint);

    const wristBall = new THREE.Mesh(new THREE.SphereGeometry(0.02), jointMat);
    wristJoint.add(wristBall);
    scene.add(cloud);

    return [shoulderJoint, elbowJoint, wristJoint];
}