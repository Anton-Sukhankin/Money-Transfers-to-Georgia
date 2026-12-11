# Компоненты светлого пути

Реестр реализации на 28 ноября 2026 года. Один экспорт обозначает одно назначение компонента. Группа указывает на эталонный экран Paper. Для каждого экспорта приведена история, в которой можно увидеть его результат. Входы и события определены в [открытом интерфейсе библиотеки](../ui/paper/index.js). Превью открываются при запущенном локальном Storybook на стандартном порту 6417.

Проверка от 28.11.2026 связывает [результаты сверки](../prototype/verification.md#paper-doc-review) с этим реестром. Для подробностей каждого способа в одной [таблице Paper и Storybook](../prototype/paper-details-handoff.md#method-frames) можно открыть экран и каждое из трёх окон.

## Основы

Для сверки со Storybook учитывайте [изменение размеров текста в макетах Paper от 28.11.2026](design-system.md#paper-type-sizes). Числовые размеры в описаниях React-компонентов относятся к текущей реализации библиотеки.

[Экран в Paper](https://app.paper.design/file/01M6J38DD9H9GFNEWH86Q7DD82/p-6-0/1D8M-0) · [Реализация](../ui/paper/base.jsx)

| Компонент | Состав, состояние и действие | Превью |
| --- | --- | --- |
| `PaperScreen` | Оболочка экрана. `pinnedHeader` закрепляет шапку с отступом до содержимого, `footer` закрепляет нижнее действие. Между ними прокручивается содержимое. [Шапка](design-system.md#pinned-screen-header) · [Футер](design-system.md#docked-actions) | [Paper](https://app.paper.design/file/01M6J38DD9H9GFNEWH86Q7DD82/p-6-0/1I1C-0) · [Storybook](http://127.0.0.1:6417/?path=/story/paper-base--screen) |
| `PaperHeader` | Заголовок, необязательное описание и действие возврата. Заголовок принимает фокус при навигации. | [Paper](https://app.paper.design/file/01M6J38DD9H9GFNEWH86Q7DD82/p-6-0/1D8N-0) · [Storybook](http://127.0.0.1:6417/?path=/story/paper-base--navigation) |
| `PaperBack` | Круглая кнопка назад или закрыть. Передаёт действие владельцу экрана или диалога. Размеры пиктограммы в Paper и React указаны в [правиле навигации](design-system.md#navigation-header). | [Paper](https://app.paper.design/file/01M6J38DD9H9GFNEWH86Q7DD82/p-6-0/1E1Z-0) · [Storybook](http://127.0.0.1:6417/?path=/story/paper-base--navigation) |
| `PaperButton` | Основная кнопка. Поддерживает действие формы, обычное и недоступное состояния. | [Paper](https://app.paper.design/file/01M6J38DD9H9GFNEWH86Q7DD82/p-6-0/1I7V-0) · [Storybook](http://127.0.0.1:6417/?path=/story/paper-base--navigation) |
| `BankMark` | Знак банка по идентификатору. Текстовое название предоставляет родитель. | [Paper](https://app.paper.design/file/01M6J38DD9H9GFNEWH86Q7DD82/p-6-0/1E29-0) · [Storybook](http://127.0.0.1:6417/?path=/story/paper-base--marks) |
| `MethodMark` | В строке списка отображает пиктограмму способа. В режиме `payout` отображает [объёмную иллюстрацию выбранного способа](transfer-detail.md#payout-icon-study). | [Paper](https://app.paper.design/file/01M6J38DD9H9GFNEWH86Q7DD82/p-6-0/1DAG-0) · [Storybook](http://127.0.0.1:6417/?path=/story/paper-base--marks) |
| `BankSummary` | Помещает бюджет в карточку отправителя, а результат выбранного способа — в карточку получателя. На выдаче результат каждого способа находится в списке. | [Paper](https://app.paper.design/file/01M6J38DD9H9GFNEWH86Q7DD82/p-6-0/1E25-0) · [Storybook](http://127.0.0.1:6417/?path=/story/paper-detail--transfer-stages) |
| `BankPair` | Две группы. После кнопки отправителя помещается бюджет, после кнопки получателя — содержимое выбранного способа. `onEdit` получает `sender` либо `bank`. Для отсутствующего отправителя выводится «Не указан». | [Paper](https://app.paper.design/file/01M6J38DD9H9GFNEWH86Q7DD82/p-6-0/1D8M-0) · [Storybook](http://127.0.0.1:6417/?path=/story/paper-base--summary) |
| `EditableAmount` | Применённая сумма в RUB или GEL. В обеих сводках примыкает к банку отправителя, «Изменить» видно справа. Вся строка вызывает `onEdit("budget")`. [Типографика суммы](design-system.md#method-surfaces). | [Paper](https://app.paper.design/file/01M6J38DD9H9GFNEWH86Q7DD82/p-6-0/1DQ8-0) · [Storybook](http://127.0.0.1:6417/?path=/story/paper-detail--crown) |

## Банк и сумма

Состав [формы 01](mobile-screen.md#entry), [локального редактора](mobile-screen.md#two-stage-summary) и их [контракты выбора](component-contracts.md#paper-inputs) определяют целевой вид. Перечень ниже описывает текущую библиотеку.

[Пустой старт в Paper](https://app.paper.design/file/01M6J38DD9H9GFNEWH86Q7DD82/p-6-0/1I1C-0) · [Заполненный старт](https://app.paper.design/file/01M6J38DD9H9GFNEWH86Q7DD82/p-6-0/1AK6-0) · [Реализация](../ui/paper/entry.jsx) · [Расхождение геометрии](design-system.md#entry-field-labels)

| Компонент | Состав, состояние и действие | Превью |
| --- | --- | --- |
| `PaperEntry` | Форма из поля бюджета, быстрых сумм, банков, условий и действий футера. Передаёт общий черновик при сравнении или применении. На главной форме доступен [сброс параметров](mobile-screen.md#entry). Крестик «Закрыть» в шапке редактора отменяет черновые правки. | [Paper](https://app.paper.design/file/01M6J38DD9H9GFNEWH86Q7DD82/p-6-0/1I1C-0) · [Storybook](http://127.0.0.1:6417/?path=/story/paper-entry--parameters) |
| `BudgetField` | Поле суммы и отдельная кнопка валюты. Ошибка связана с полем. Доступность ввода задаёт форма или редактор. [Размеры и отступы](design-system.md#budget-currency-control) · [Учебный ввод GEL](mobile-screen.md#gel-target). | [Paper](https://app.paper.design/file/01M6J38DD9H9GFNEWH86Q7DD82/p-6-0/1H56-0) · [Storybook](http://127.0.0.1:6417/?path=/story/paper-entry--budget) |
| `QuickAmounts` | Чипы быстрых сумм в форме и редакторе суммы. [Набор на старте, выбор и сброс](mobile-screen.md#entry) · [Оформление и сетка](design-system.md#screen-fill). | [Paper](https://app.paper.design/file/01M6J38DD9H9GFNEWH86Q7DD82/p-6-0/1I8C-0) · [Storybook](http://127.0.0.1:6417/?path=/story/paper-entry--presets) |
| `BankList` | Строки с логотипом передают идентификатор банка. В модальном окне показывают текущий банк круглой отметкой справа по [спецификации параметров](mobile-screen.md#entry). | [Paper](https://app.paper.design/file/01M6J38DD9H9GFNEWH86Q7DD82/p-6-0/1ASD-0) · [Storybook](http://127.0.0.1:6417/?path=/story/paper-entry--recipient-bank) |
| `PaperBankField` | Поле банка с ролью отправителя или получателя, приглашением либо подтверждённым названием. Открывает соответствующий список. | [Paper](https://app.paper.design/file/01M6J38DD9H9GFNEWH86Q7DD82/p-6-0/1AK6-0) · [Storybook](http://127.0.0.1:6417/?path=/story/paper-entry--both-banks) |
| `PaperBankPicker` | Нажатие строки сразу выбирает банк и закрывает окно. Закрытие крестиком сохраняет значение поля. | [Paper](https://app.paper.design/file/01M6J38DD9H9GFNEWH86Q7DD82/p-6-0/1AEK-0) · [Storybook](http://127.0.0.1:6417/?path=/story/paper-entry--sender-bank) |
| `AmountEditor` | Окно с черновиком и вложенным выбором валюты. `receiveTarget` включает ввод GEL в учебном пути. В остальных сценариях GEL может объяснять ограничение. Применение возвращает сумму и валюту родителю, закрытие отменяет правку. [Состояния](mobile-screen.md#two-stage-summary). | [Paper](https://app.paper.design/file/01M6J38DD9H9GFNEWH86Q7DD82/p-6-0/1CCT-0) · [Storybook: RUB](http://127.0.0.1:6417/?path=/story/paper-amount-editor--rubles) · [Storybook: GEL](http://127.0.0.1:6417/?path=/story/paper-amount-editor--lari-target) |
| `ConditionSwitch` | Независимое условие. Описание лимита появляется при наличии значения. На стартовой форме переключатель центрирован относительно текстового блока. История использует реальную форму и позволяет скрыть описание лимита. | [Paper](https://app.paper.design/file/01M6J38DD9H9GFNEWH86Q7DD82/p-6-0/1I6D-0) · [Storybook](http://127.0.0.1:6417/?path=/story/paper-entry--subscription) |
| `CurrencyList` | Выбор режима RUB/GEL. Возвращает валюту родителю. В модальном окне круг с точкой справа отмечает текущую валюту. В сценарии без расчёта список также объясняет ограничение. | [Paper](https://app.paper.design/file/01M6J38DD9H9GFNEWH86Q7DD82/p-6-0/1CJZ-0) · [Storybook](http://127.0.0.1:6417/?path=/story/paper-entry--currencies) |
| `LariUnavailable` | Объясняет недоступность обратного расчёта и возвращает к выбору валюты. | Начальная форма — в Storybook · [Storybook](http://127.0.0.1:6417/?path=/story/paper-entry--lari-state) |

## Варианты перевода

Принятый состав и действия на [экране 02](mobile-screen.md#results) используют [контракты компонентов выдачи](component-contracts.md#paper-comparison).

[Экран в Paper](https://app.paper.design/file/01M6J38DD9H9GFNEWH86Q7DD82/p-6-0/1D8M-0) · [Реализация](../ui/paper/results.jsx)

| Компонент | Состав, состояние и действие | Превью |
| --- | --- | --- |
| `PaperResults` | Шапка, сводка банка, доступный порядок и список. Заменяет содержание при ожидании, отсутствии результата или ошибке. | [Paper](https://app.paper.design/file/01M6J38DD9H9GFNEWH86Q7DD82/p-6-0/1D8M-0) · [Storybook](http://127.0.0.1:6417/?path=/story/paper-results--found) |
| `PaperSort` | Сегменты или компактный список по доступной ширине. Передаёт критерий упорядочивания родителю. | [Paper](https://app.paper.design/file/01M6J38DD9H9GFNEWH86Q7DD82/p-6-0/1D9U-0) · [Storybook](http://127.0.0.1:6417/?path=/story/paper-results--sorting) |
| `PaperResultList` | Счётчик, валюта и повторяемые строки; пояснение о потерях появляется при наличии потерь. | [Paper](https://app.paper.design/file/01M6J38DD9H9GFNEWH86Q7DD82/p-6-0/1DA2-0) · [Storybook](http://127.0.0.1:6417/?path=/story/paper-results--result-list) |
| `PaperResultRow` | Способ, его знак, срок при наличии, сумма и условный процент. Действие передаёт идентификатор строки. Известную и отсутствующую суммы можно увидеть рядом в сценарии двух веток. [Выравнивание и интервалы](mobile-screen.md#result-spacing). | [Paper](https://app.paper.design/file/01M6J38DD9H9GFNEWH86Q7DD82/p-6-0/1DAE-0) · [Storybook](http://127.0.0.1:6417/?path=/story/paper-results--row) · [Учебный сценарий](../app/README.md#route-data-demo) |
| `PaperLossNote` | Подпись относит потери к ориентиру НБГ. Используется под списком. | [Paper](https://app.paper.design/file/01M6J38DD9H9GFNEWH86Q7DD82/p-6-0/1DC4-0) · [Storybook](http://127.0.0.1:6417/?path=/story/paper-results--loss-reference) |
| `PaperResultsState` | Ожидание, пустая выдача, отсутствие котировки или ошибка. Доступные действия зависят от причины. | [Paper](https://app.paper.design/file/01M6J38DD9H9GFNEWH86Q7DD82/p-6-0/170U-0) · [Storybook](http://127.0.0.1:6417/?path=/story/paper-results--state-content) |

<a id="paper-detail-exports"></a>

## Подробности способа

[Экран 03 и его окна](transfer-detail.md) связывают описанные здесь компоненты с местом в макете, данными способа и действием пользователя.

[Экран в Paper](https://app.paper.design/file/01M6J38DD9H9GFNEWH86Q7DD82/p-6-0/1DPA-0) · [Реализация](../ui/paper/detail.jsx)

| Компонент | Состав, состояние и действие | Превью |
| --- | --- | --- |
| `PaperDetail` | Отправитель с бюджетом, получатель с результатом и показателями способа, три доступных окна и условные секции. Фон и данные окна принадлежат одному способу. [Экран и состояния](transfer-detail.md#detail-blocks). | [Paper](https://app.paper.design/file/01M6J38DD9H9GFNEWH86Q7DD82/p-6-0/1DPA-0) · [Storybook](http://127.0.0.1:6417/?path=/story/paper-detail--crown) |
| `PaperAmountCard` | Верхняя секция показывает [рассчитанный итог только для чтения](transfer-detail.md#stage-detail), валюту, [срок и предупреждение при наличии](transfer-detail.md#receipt-time-display). При известном способе справа видна его иллюстрация. Нижняя секция PaperMetrics и её разделитель появляются при наличии показателей. | [Paper](https://app.paper.design/file/01M6J38DD9H9GFNEWH86Q7DD82/p-6-0/1DQI-0) · [Storybook](http://127.0.0.1:6417/?path=/story/paper-detail--amount) |
| `PaperMetrics` | Потери и надёжность могут поступать независимо. Пустая метрика освобождает место. | [Paper](https://app.paper.design/file/01M6J38DD9H9GFNEWH86Q7DD82/p-6-0/1DQT-0) · [Storybook](http://127.0.0.1:6417/?path=/story/paper-detail--metrics) |
| `PaperDetailAction` | Кнопка открывает раздел и передаёт тип окна. Под названием — описание содержания из `detail.actionDescriptions` для текущего расчёта, текст 13/16 px цвета `#676D67`. Диктор читает название и описание. [Правило содержания](ux-scenario.md#details) · [Сетка строк](transfer-detail.md#detail-blocks). | [Paper](https://app.paper.design/file/01M6J38DD9H9GFNEWH86Q7DD82/p-6-0/1DRB-0) · [Storybook](http://127.0.0.1:6417/?path=/story/paper-detail--dialog) |
| `PaperDialog` | Заголовок, необязательный контекст под ним, кнопка закрытия и сменное содержание. Для трёх окон подробностей `contextSize="regular"` применяет [размер и отступ описания](design-system.md#navigation-header). Компонент обеспечивает [закреплённую шапку](design-system.md#pinned-screen-header), прокрутку содержимого, модальный фокус и возврат к вызвавшей кнопке. Затемнение охватывает [системную строку](design-system.md#device-status). | [Paper](https://app.paper.design/file/01M6J38DD9H9GFNEWH86Q7DD82/p-6-0/146Q-0) · [Storybook](http://127.0.0.1:6417/?path=/story/paper-detail--dialog) |
| `PaperDialogResult` | Итог выбранной формы получения. Перед подписью проходит сплошная линия 1 px, с обеих сторон до текста по 16 px. Под значением при необходимости показаны срок или причина неизвестного итога. | [Paper](https://app.paper.design/file/01M6J38DD9H9GFNEWH86Q7DD82/p-6-0/1FPI-0) · [Storybook](http://127.0.0.1:6417/?path=/story/paper-detail--cash-dialog-result) |
| `ReceiptFormControl` | Переключатель «На счёт» и «Наличными» в карточке способа. Выбор обновляет получателя, сумму и содержание трёх окон. | [Paper](https://app.paper.design/file/01M6J38DD9H9GFNEWH86Q7DD82/p-6-0/1G3P-0) · [Storybook](http://127.0.0.1:6417/?path=/story/paper-detail--crown) |
| `PaperCalculation` | Строки показателей из текущего расчёта, итог выбранной ветки и пояснение. Подтверждённый ноль и неизвестная комиссия различаются. | [Paper](https://app.paper.design/file/01M6J38DD9H9GFNEWH86Q7DD82/p-6-0/146Q-0) · [Storybook](http://127.0.0.1:6417/?path=/story/paper-detail--calculation) · [Проверка двух веток](../app/README.md#route-data-demo) |
| `PaperReceipt` | Порядок действий или альтернативные варианты получения. Общие условия и ссылка относятся к текущему способу. [Оформление линии, маркеров и текста](design-system.md#receipt-route-layout). | [Paper](https://app.paper.design/file/01M6J38DD9H9GFNEWH86Q7DD82/p-6-0/147C-0) · [Storybook](http://127.0.0.1:6417/?path=/story/paper-detail--receipt) |
| `PaperPreparation` | Шаги в виде текста или пары «название и пояснение», необязательные шаблон назначения и PaperNotice для выбранного способа. | [Paper](https://app.paper.design/file/01M6J38DD9H9GFNEWH86Q7DD82/p-6-0/151S-0) · [Storybook](http://127.0.0.1:6417/?path=/story/paper-detail--preparation) |
| `PaperNotice` | Знак и текст выровнены по верхнему краю серой плашки по [эталону предупреждения](design-system.md#preparation-notice). Вызывается при наличии предупреждения. | [Paper](https://app.paper.design/file/01M6J38DD9H9GFNEWH86Q7DD82/p-6-0/1525-0) · [Storybook](http://127.0.0.1:6417/?path=/story/paper-detail--notice) |
| `PaperOtherBanks` | Другие банки именно этого способа. Пустое значение скрывает раздел. | [Paper](https://app.paper.design/file/01M6J38DD9H9GFNEWH86Q7DD82/p-6-0/15LJ-0) · [Storybook](http://127.0.0.1:6417/?path=/story/paper-detail--other-banks) |
| `PaperProviderFooter` | Показывается при наличии внешнего действия. Видна только кнопка со стрелкой. Доступное описание и обработчик принадлежат одному способу. | [Paper](https://app.paper.design/file/01M6J38DD9H9GFNEWH86Q7DD82/p-6-0/1780-0) · [Storybook](http://127.0.0.1:6417/?path=/story/paper-detail--provider) |

## Как собрать и проверить весь путь

| Место в интерфейсе (`data-block`) | Что передаёт приложение | Когда меняется |
| --- | --- | --- |
| `parameters.budget`, `parameters.senderBank`, `parameters.bank`, `parameters.conditions` | Поля черновика `budget`, `currency`, `sender`, `bank`, `conditions`; лимит подписки — необязательная сумма в рублях | Ввод, выбор или восстановление применённых параметров |
| `results.bankSummary.senderName`, `results.bankSummary.bankName`, `results.bankSummary.budget` | Названия по `parameters.sender` и `parameters.bank`, отформатированное значение `parameters.budget` | Когда готов очередной расчёт. В подробностях используются те же значения под ключом `detail.bankSummary` |
| `results.sort`, `results.list`, `results.method` | Доступные критерии, массив результатов; у строки `data-method` содержит идентификатор способа | Изменение расчёта обновляет весь список. Смена порядка переставляет те же результаты |
| `detail.quote`, `detail.metrics` | `amount` в GEL, срок, потери в GEL и процентах, надёжность в процентах | Все значения берутся из выбранной строки. Необязательные показатели исчезают по отдельности |
| `detail.calculation`, `detail.receipt`, `detail.preparation` | `detail.costRows` с единицами, `receipt` с шагами и пояснениями, `receiptLayout` для последовательности или альтернатив, `receiptLink`, `steps`, `template`, `notice` | Панель открывается с данными выбранного способа. При смене способа открытая панель сбрасывается |
| `detail.otherBanks`, `detail.provider` | `detail.otherBanks`, доступное описание `detail.providerCaption` и действие `onExternal(id)` | Секция появляется, когда соответствующие данные или переход применимы |

[PaperFlow](../app/PaperFlow.jsx) владеет черновиком, применённым сравнением, порядком списка и выбранным способом. Редактор можно закрыть с возвратом к месту открытия. При применении нового расчёта список и детали получают один снимок данных. Ожидание и повтор после ошибки проверяются отдельно. [Сквозной пример](http://127.0.0.1:6417/?path=/story/paper-flow--main) · [Повтор расчёта](http://127.0.0.1:6417/?path=/story/paper-flow--retry).

По решению пользователя от 10.12.2026 эталон для примеров Storybook — React-приложение. Основная история использует режим «Учебные данные» и те же компоненты сценария, что и мобильный просмотр. История заставки использует логотип, стили и переход приложения. В USDT доступны выбор объявления, карточка выбранного продавца и её окна. Снимки от 26 ноября подписаны как датированные примеры. [Стартовая заставка](http://127.0.0.1:6417/?path=/story/paper-flow--launch) · [Выбор объявления](http://127.0.0.1:6417/?path=/story/paper-detail--usdt-offers) · [Условия объявления](http://127.0.0.1:6417/?path=/story/paper-detail--usdt-terms)

Для пяти строк в демонстрации TBC при 150 000 ₽ используется набор, воспроизведённый в Paper. В исходном архиве параметры этого набора — «Все банки». Примеры порядков «Быстрее» и «Надёжнее» заданы для показа взаимодействия. Учебная модель других параметров умеет сортировать по сумме. Снимки от 26 ноября с другими итогами вынесены в свои истории. Источник значений и область применения сохраняются при передаче в компонент. [Учебные данные и адаптер](../ui/paper/data.mjs) · [Спецификация](mobile-screen.md).

В демонстрации у USDT и агента есть активное внешнее действие, у «Золотой Короны», карты/IBAN и межбанка футер скрыт. Подключение внешнего адреса передаётся приложением через `onExternal`. Пока адрес ожидает интеграции, нажатие открывает локальное пояснение. Ссылка на условия получения в окне «Короны» имеет отдельное назначение.
