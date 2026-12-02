# Телеграм бот · RF → GE Transfer Monitor

В [описании интерфейса](%D0%9F%D0%B5%D1%80%D0%B2%D0%BE%D0%B8%D1%81%D1%82%D0%BE%D1%87%D0%BD%D0%B8%D0%BA%D0%B8/rf-ge-transfer-monitor-sources.md) собраны текущие пользовательские пути, связи данных, пример расчёта, матрица пяти банков и гипотезы для UX.

## Цель проекта

Помочь человеку сравнить способы перевода из России в Грузию по сумме к получению, сроку и условиям. Работа над UX начинается с устройства калькулятора и карточек маршрутов. Правила расчёта, рейтинга и доступности будут уточняться отдельно.

Первые два сценария для проектирования — сравнить способы для уже известного банка и выбрать банк по условиям. Для первого сценария обсуждали переход из выбранного результата к инструкции, требованиям банка и нужным документам с сохранением суммы и банка.

## Скриншоты

Кадры пронумерованы в порядке прокрутки внутри трёх вкладок. Некоторые соседние кадры перекрываются. Кадр 05 показывает раскрытое состояние карточки из кадра 04.

### 01 Калькулятор

Вводные и настройки расчёта, карточки маршрутов и раскрытая инструкция.

- [01-calculator-overview.png](%D0%9F%D0%B5%D1%80%D0%B2%D0%BE%D0%B8%D1%81%D1%82%D0%BE%D1%87%D0%BD%D0%B8%D0%BA%D0%B8/%D0%A1%D0%BA%D1%80%D0%B8%D0%BD%D1%88%D0%BE%D1%82%D1%8B/01%20%D0%9A%D0%B0%D0%BB%D1%8C%D0%BA%D1%83%D0%BB%D1%8F%D1%82%D0%BE%D1%80/01-calculator-overview.png)
- [02-calculator-settings.png](%D0%9F%D0%B5%D1%80%D0%B2%D0%BE%D0%B8%D1%81%D1%82%D0%BE%D1%87%D0%BD%D0%B8%D0%BA%D0%B8/%D0%A1%D0%BA%D1%80%D0%B8%D0%BD%D1%88%D0%BE%D1%82%D1%8B/01%20%D0%9A%D0%B0%D0%BB%D1%8C%D0%BA%D1%83%D0%BB%D1%8F%D1%82%D0%BE%D1%80/02-calculator-settings.png)
- [03-results-usdt-and-bank-transfer.png](%D0%9F%D0%B5%D1%80%D0%B2%D0%BE%D0%B8%D1%81%D1%82%D0%BE%D1%87%D0%BD%D0%B8%D0%BA%D0%B8/%D0%A1%D0%BA%D1%80%D0%B8%D0%BD%D1%88%D0%BE%D1%82%D1%8B/01%20%D0%9A%D0%B0%D0%BB%D1%8C%D0%BA%D1%83%D0%BB%D1%8F%D1%82%D0%BE%D1%80/03-results-usdt-and-bank-transfer.png)
- [04-results-agent-and-koronapay.png](%D0%9F%D0%B5%D1%80%D0%B2%D0%BE%D0%B8%D1%81%D1%82%D0%BE%D1%87%D0%BD%D0%B8%D0%BA%D0%B8/%D0%A1%D0%BA%D1%80%D0%B8%D0%BD%D1%88%D0%BE%D1%82%D1%8B/01%20%D0%9A%D0%B0%D0%BB%D1%8C%D0%BA%D1%83%D0%BB%D1%8F%D1%82%D0%BE%D1%80/04-results-agent-and-koronapay.png)
- [05-agent-instructions-expanded.png](%D0%9F%D0%B5%D1%80%D0%B2%D0%BE%D0%B8%D1%81%D1%82%D0%BE%D1%87%D0%BD%D0%B8%D0%BA%D0%B8/%D0%A1%D0%BA%D1%80%D0%B8%D0%BD%D1%88%D0%BE%D1%82%D1%8B/01%20%D0%9A%D0%B0%D0%BB%D1%8C%D0%BA%D1%83%D0%BB%D1%8F%D1%82%D0%BE%D1%80/05-agent-instructions-expanded.png)
- [06-results-card-and-iban.png](%D0%9F%D0%B5%D1%80%D0%B2%D0%BE%D0%B8%D1%81%D1%82%D0%BE%D1%87%D0%BD%D0%B8%D0%BA%D0%B8/%D0%A1%D0%BA%D1%80%D0%B8%D0%BD%D1%88%D0%BE%D1%82%D1%8B/01%20%D0%9A%D0%B0%D0%BB%D1%8C%D0%BA%D1%83%D0%BB%D1%8F%D1%82%D0%BE%D1%80/06-results-card-and-iban.png)

### 02 Банки Грузии

Выбор BOG / SOLO, карточка банка и сравнительная матрица пяти банков.

- [07-banks-bog-selection.png](%D0%9F%D0%B5%D1%80%D0%B2%D0%BE%D0%B8%D1%81%D1%82%D0%BE%D1%87%D0%BD%D0%B8%D0%BA%D0%B8/%D0%A1%D0%BA%D1%80%D0%B8%D0%BD%D1%88%D0%BE%D1%82%D1%8B/02%20%D0%91%D0%B0%D0%BD%D0%BA%D0%B8%20%D0%93%D1%80%D1%83%D0%B7%D0%B8%D0%B8/07-banks-bog-selection.png)
- [08-bog-card-start.png](%D0%9F%D0%B5%D1%80%D0%B2%D0%BE%D0%B8%D1%81%D1%82%D0%BE%D1%87%D0%BD%D0%B8%D0%BA%D0%B8/%D0%A1%D0%BA%D1%80%D0%B8%D0%BD%D1%88%D0%BE%D1%82%D1%8B/02%20%D0%91%D0%B0%D0%BD%D0%BA%D0%B8%20%D0%93%D1%80%D1%83%D0%B7%D0%B8%D0%B8/08-bog-card-start.png)
- [09-bog-card-details.png](%D0%9F%D0%B5%D1%80%D0%B2%D0%BE%D0%B8%D1%81%D1%82%D0%BE%D1%87%D0%BD%D0%B8%D0%BA%D0%B8/%D0%A1%D0%BA%D1%80%D0%B8%D0%BD%D1%88%D0%BE%D1%82%D1%8B/02%20%D0%91%D0%B0%D0%BD%D0%BA%D0%B8%20%D0%93%D1%80%D1%83%D0%B7%D0%B8%D0%B8/09-bog-card-details.png)
- [10-bog-card-to-bank-matrix.png](%D0%9F%D0%B5%D1%80%D0%B2%D0%BE%D0%B8%D1%81%D1%82%D0%BE%D1%87%D0%BD%D0%B8%D0%BA%D0%B8/%D0%A1%D0%BA%D1%80%D0%B8%D0%BD%D1%88%D0%BE%D1%82%D1%8B/02%20%D0%91%D0%B0%D0%BD%D0%BA%D0%B8%20%D0%93%D1%80%D1%83%D0%B7%D0%B8%D0%B8/10-bog-card-to-bank-matrix.png)
- [11-bank-matrix.png](%D0%9F%D0%B5%D1%80%D0%B2%D0%BE%D0%B8%D1%81%D1%82%D0%BE%D1%87%D0%BD%D0%B8%D0%BA%D0%B8/%D0%A1%D0%BA%D1%80%D0%B8%D0%BD%D1%88%D0%BE%D1%82%D1%8B/02%20%D0%91%D0%B0%D0%BD%D0%BA%D0%B8%20%D0%93%D1%80%D1%83%D0%B7%D0%B8%D0%B8/11-bank-matrix.png)

### 03 Нюансы перевода

Назначение платежа, комплаенс, документы и скрытые потери.

- [12-payment-purpose-templates.png](%D0%9F%D0%B5%D1%80%D0%B2%D0%BE%D0%B8%D1%81%D1%82%D0%BE%D1%87%D0%BD%D0%B8%D0%BA%D0%B8/%D0%A1%D0%BA%D1%80%D0%B8%D0%BD%D1%88%D0%BE%D1%82%D1%8B/03%20%D0%9D%D1%8E%D0%B0%D0%BD%D1%81%D1%8B%20%D0%BF%D0%B5%D1%80%D0%B5%D0%B2%D0%BE%D0%B4%D0%B0/12-payment-purpose-templates.png)
- [13-credo-template-and-compliance.png](%D0%9F%D0%B5%D1%80%D0%B2%D0%BE%D0%B8%D1%81%D1%82%D0%BE%D1%87%D0%BD%D0%B8%D0%BA%D0%B8/%D0%A1%D0%BA%D1%80%D0%B8%D0%BD%D1%88%D0%BE%D1%82%D1%8B/03%20%D0%9D%D1%8E%D0%B0%D0%BD%D1%81%D1%8B%20%D0%BF%D0%B5%D1%80%D0%B5%D0%B2%D0%BE%D0%B4%D0%B0/13-credo-template-and-compliance.png)
- [14-compliance-documents.png](%D0%9F%D0%B5%D1%80%D0%B2%D0%BE%D0%B8%D1%81%D1%82%D0%BE%D1%87%D0%BD%D0%B8%D0%BA%D0%B8/%D0%A1%D0%BA%D1%80%D0%B8%D0%BD%D1%88%D0%BE%D1%82%D1%8B/03%20%D0%9D%D1%8E%D0%B0%D0%BD%D1%81%D1%8B%20%D0%BF%D0%B5%D1%80%D0%B5%D0%B2%D0%BE%D0%B4%D0%B0/14-compliance-documents.png)
- [15-hidden-costs-conversion.png](%D0%9F%D0%B5%D1%80%D0%B2%D0%BE%D0%B8%D1%81%D1%82%D0%BE%D1%87%D0%BD%D0%B8%D0%BA%D0%B8/%D0%A1%D0%BA%D1%80%D0%B8%D0%BD%D1%88%D0%BE%D1%82%D1%8B/03%20%D0%9D%D1%8E%D0%B0%D0%BD%D1%81%D1%8B%20%D0%BF%D0%B5%D1%80%D0%B5%D0%B2%D0%BE%D0%B4%D0%B0/15-hidden-costs-conversion.png)
- [16-hidden-costs-and-returns.png](%D0%9F%D0%B5%D1%80%D0%B2%D0%BE%D0%B8%D1%81%D1%82%D0%BE%D1%87%D0%BD%D0%B8%D0%BA%D0%B8/%D0%A1%D0%BA%D1%80%D0%B8%D0%BD%D1%88%D0%BE%D1%82%D1%8B/03%20%D0%9D%D1%8E%D0%B0%D0%BD%D1%81%D1%8B%20%D0%BF%D0%B5%D1%80%D0%B5%D0%B2%D0%BE%D0%B4%D0%B0/16-hidden-costs-and-returns.png)
