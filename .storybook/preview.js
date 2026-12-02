import { devices } from '../app/phone/devices.mjs';
import './specimens.css';

export default {
  globalTypes: {
    device: {
      name: 'Устройство',
      description: 'Выбрать устройство для просмотра',
      toolbar: {
        icon: 'mobile',
        dynamicTitle: true,
        items: [
          ...devices.map(({ id, name, width }) => ({ value: id, title: name, right: width + ' px' })),
          { value: 'responsive', title: 'Без рамки' },
        ],
      },
    },
  },
  initialGlobals: { device: devices[0].id },
  parameters: {
    layout: 'fullscreen',
    options: { storySort: { order: ['Основной путь', 'Светлая библиотека', ['Основы', '01 Параметры', '02 Варианты перевода', '03 Подробности']] } },
  },
};
