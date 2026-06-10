from utils.quaternion import Quaternion

class Imus:
    def __init__(self, line: str = ''):
        self.data = {
            '#0': Quaternion(),
            '#1': Quaternion(),
            '#2': Quaternion(),
            '#3': Quaternion()
        }

        self.fresh_id = '#0'

        if line != '':
            parts = line.split(' ')
            self.update(parts)

    def update(self, parts: str):
        idx = parts[1]
        self.data[idx].w = parts[4]
        self.data[idx].x = parts[5]
        self.data[idx].y = parts[6]
        self.data[idx].z = parts[7]
        self.fresh_id = idx