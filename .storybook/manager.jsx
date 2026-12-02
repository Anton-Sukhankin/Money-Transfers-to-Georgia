import React, { useLayoutEffect, useRef } from 'react';
import { addons, types, useGlobals } from 'storybook/manager-api';
import { devices, fitDeviceToStage, syncDeviceBackdrop } from '../app/phone/devices.mjs';
import '../app/phone/device-frame.css';
import './device-canvas.css';

function DeviceCanvas({ children }) {
  const [globals] = useGlobals();
  const model = devices.find(device => device.id === (globals.device ?? devices[0].id));
  const stage = useRef(null);
  const shell = useRef(null);
  const screen = useRef(null);
  useLayoutEffect(() => syncDeviceBackdrop(screen.current), []);
  useLayoutEffect(() => {
    if (model) return fitDeviceToStage(stage.current, shell.current);
  }, [model]);

  // Keep the Storybook iframe mounted, including when switching to the unframed canvas.
  return <div className="sb-device-canvas" data-framed={!!model}>
    <div className="phone-stage" ref={stage}>
      <div ref={shell} className={model ? 'device device-' + model.id : 'sb-device-fluid'}>
        <div className="device-frame"><div className="device-screen" ref={screen}>
          <div className="phone-status" aria-hidden="true">9:41</div>
          <div className="sb-device-content">{children}</div>
        </div></div>
        {['stripe', 'header', 'sensors', 'btns', 'power', 'home'].map(part =>
          <div key={part} className={'device-' + part} aria-hidden="true" />)}
      </div>
    </div>
  </div>;
}

addons.register('transfer-monitor/device', () => {
  addons.add('transfer-monitor/device/canvas', { type: types.PREVIEW, render: DeviceCanvas });
});
