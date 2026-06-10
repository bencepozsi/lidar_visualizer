use serde::Serialize;
use nalgebra::{Matrix, Const, ArrayStorage};

#[derive(Serialize, Debug)]
pub struct Quaternion {
    w: f32,
    x: f32,
    y: f32,
    z: f32
}

impl Quaternion {
    pub fn from_matrix(matrix: Matrix<f32, nalgebra::Const<4>, Const<1>, ArrayStorage<f32, 4, 1>> ) -> Self {
        Quaternion{ w: matrix[3], x: matrix[0], y: matrix[1], z: matrix[2] }
    }
}