use serde::Serialize;

use crate::dto::quaternion::Quaternion;

#[derive(Serialize, Debug)]
#[serde(tag = "type", content = "data", rename_all = "lowercase")]
pub enum GlassData {
    Imu(Quaternion),
    Keypress(u8),
}