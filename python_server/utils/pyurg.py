#!/usr/bin/env python
# -*- coding:utf-8 -*-

# The MIT License
#
# Copyright (c) 2010 Yota Ichino
#
# Permission is hereby granted, free of charge, to any person obtaining a copy
# of this software and associated documentation files (the "Software"), to deal
# in the Software without restriction, including without limitation the rights
# to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
# copies of the Software, and to permit persons to whom the Software is
# furnished to do so, subject to the following conditions:
#
# The above copyright notice and this permission notice shall be included in
# all copies or substantial portions of the Software.
#
# THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
# IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
# FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
# AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
# LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
# OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
# THE SOFTWARE.

import serial
import re
import math
import time

class UrgDevice(serial.Serial):
    def __init__(self):
        super(serial.Serial, self).__init__()
        self.pp_params = {}

    def __del__(self):
        self.laser_off()

    def connect(self, port = '/dev/ttyACM0', baudrate = 115200, timeout = 0.1):
        '''
        Connect to URG device
        port      : Port or device name. ex:/dev/ttyACM0, COM1, etc...
        baudrate  : Set baudrate. ex: 9600, 38400, etc...
        timeout   : Set timeout[sec]
        '''
        self.port = port
        self.baudrate = baudrate
        self.timeout = timeout
        try:
            self.open()
        except:
            return False
        
        if not self.is_open:
            return False

        self.set_scip2()
        self.get_parameter()
        return True

    def flush_input_buf(self):
        '''Clear input buffer.'''
        self.reset_input_buffer()

    def send_command(self, cmd):
        '''Send command to device.'''
        self.write(cmd.encode('utf-8'))

    def __receive_data(self):
        lines = []
        while True:
            line = self.readline().decode('utf-8')
            if not line: # Timeout reached
                break
            lines.append(line)
            # SCIP 2.0 packets end with a single LF on an empty line (\n\n)
            if line == '\n':
                break
        return lines
    
    def set_scip2(self):
        '''Set SCIP2.0 protcol'''
        self.flush_input_buf()
        self.send_command('SCIP2.0\n')
        time.sleep(0.1)
        get = self.__receive_data()
        resp = "".join(get)

        if '00P' in resp:
            print("Switched to SCIP 2.0 successfully.")
            return True
        elif '0Ee' in resp:
            print("Sensor is already in SCIP 2.0 or rejected the switch.")
            return True
        else:
            print(f"Unexpected response: {get}")
            return False

    def get_version(self):
        '''Get version information.'''
        if not self.is_open:
            return False

        self.flush_input_buf()
        self.send_command('VV\n')
        time.sleep(0.1)
        get = self.__receive_data()
        return get

    def get_parameter(self):
        '''Get device parameter'''
        if not self.is_open:
            return False
        
        self.flush_input_buf()
        self.send_command('PP\n')
        time.sleep(0.1)
        get = self.__receive_data()
        
        # check expected value
        if not (get[:2] == ['PP\n', '00P\n']):
            print("Getting parameter unexpected value:", get[:2])
            return False
        
        # pick received data out of parameters
        self.pp_params = {}
        for item in get[2:10]:
            tmp = re.split(r':|;', item)[:2]
            self.pp_params[tmp[0]] = tmp[1]
        return self.pp_params

    def laser_on(self):
        '''Turn on the laser.'''
        if not self.is_open:
            return False
        
        time.sleep(0.1)
        self.flush_input_buf()
        self.send_command('BM\n')
        
        get = self.__receive_data()
        
        if not(get == ['BM\n', '00P\n', '\n']) and not(get == ['BM\n', '02R\n', '\n']):
            return False
        return True
        
    def laser_off(self):
        '''Turn off the laser.'''
        if not self.is_open:
            return False

        self.flush_input_buf()
        self.send_command('QT\n')
        get = self.__receive_data()
        
        if not(get == ['QT\n', '00P\n', '\n']):
            return False
        return True
    
    def __decode(self, encode_str):
        '''Return a numeric which converted encoded string from numeric'''
        decode = 0
        
        for c in encode_str:
            decode <<= 6
            decode &= ~0x3f
            decode |= ord(c) - 0x30
            
        return decode

    def __decode_length(self, encode_str, byte):
        '''Return leght data as list'''
        data = []
        
        for i in range(0, len(encode_str), byte):
            split_str = encode_str[i : i+byte]
            data.append(self.__decode(split_str))
            
        return data

    def index2rad(self, index):
        '''Convert index to radian and reurun.'''
        rad = (2.0 * math.pi) * (index - int(self.pp_params['AFRT'])) / int(self.pp_params['ARES'])
        return rad

    def create_capture_command(self):
        '''create capture command.'''
        cmd = 'GD' + self.pp_params['AMIN'].zfill(4) + self.pp_params['AMAX'].zfill(4) + '01\n'
        return cmd

    def scan_sec(self):
        '''Return time of a cycle.'''
        rpm = float(self.pp_params['SCAN'])
        return (60.0 / rpm)
        
    def capture(self):
        # Receive lenght data
        cmd = self.create_capture_command()
        self.flush_input_buf()
        self.send_command(cmd)
        time.sleep(0.2)
        get = self.__receive_data()
        
        # checking the answer
        if len(get) < 2 or get[0].strip() != cmd.strip() or get[1].strip() != '00P':
            #print(f"False answer. Received: {get[:2]}")
            return [], -1
        
        # decode the timestamp
        tm_str = get[2][:-1] # timestamp
        timestamp = self.__decode(tm_str)
        
        # decode length data
        length_byte = 0
        line_decode_str = ''
        if cmd[:2] == ('GS' or 'MS'):
            length_byte = 2
        elif cmd[:2] == ('GD' or 'MD'):
            length_byte = 3
        # Combine different lines which mean length data
        NUM_OF_CHECKSUM = -2
        for line in get[3:]:
            line_decode_str += line[:NUM_OF_CHECKSUM]

        self.length_data = self.__decode_length(line_decode_str, length_byte)
        return (self.length_data, timestamp)
    
def main():
    urg = UrgDevice()
    if not urg.connect():
        print('Connect error')
        exit()

    urg.laser_on()
    for i in range(10):
        data, tm = urg.capture()
        if data == 0:
            continue
        print(len(data), tm)
    urg.laser_off()

if __name__ == '__main__':
    main()
