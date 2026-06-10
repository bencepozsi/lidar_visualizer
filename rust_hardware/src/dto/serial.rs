use serde::Serialize;

#[derive(Serialize)]
pub struct SerialMessage {
    #[serde(rename = "type")]
    pub msg_type: String,
    pub sensor: String,
    pub value: String,
}