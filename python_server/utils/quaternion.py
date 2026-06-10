class Quaternion:
    w: float = 0.0
    x: float = 0.0
    y: float = 0.0
    z: float = 0.0

    def __str__(self):
        return "w: " + self.w + " x: " + self.x + " y: " + self.y + " z: " + self.z
    
    def __dict__(self):
        return {
            'w': self.w,
            'x': self.x,
            'y': self.y,
            'z': self.z,
        }