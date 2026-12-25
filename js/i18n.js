// Interface languages: uk (default), en, pl, ru, ro (Moldovan = Romanian, Latin script).
// The interface is written in Ukrainian; this file translates texts (also the ones created later by scripts).
(() => {
  'use strict';
  // To add a language: put it at the end of LANGS here and in viz/lang.js, then add its text as the next
  // value in each row of both files. A row without that value shows English until it is translated.
  const LANGS = { uk: 'Українська', en: 'English', pl: 'Polski', ru: 'Русский', ro: 'Moldovenească' };
  // [uk, en, pl, ru, ro]
  const T = [
    ['Не вдалося зберегти відео. Відкрий програму в браузері.', 'Could not save the video. Open the app in a browser.', 'Nie udało się zapisać wideo. Otwórz program w przeglądarce.', 'Не удалось сохранить видео. Открой программу в браузере.', 'Videoul nu s-a putut salva. Deschide programul în browser.'],
    ['Монтаж', 'Editor', 'Montaż', 'Монтаж', 'Montaj'],
    ['Візуалізатор', 'Visualizer', 'Wizualizator', 'Визуализатор', 'Vizualizator'],
    ['ШІ-картинки', 'AI images', 'Obrazy AI', 'ИИ-картинки', 'Imagini AI'],
    ['ШІ-картинка', 'AI image', 'Obraz AI', 'ИИ-картинка', 'Imagine AI'],
    ['Показати заставку', 'Show intro', 'Pokaż intro', 'Показать заставку', 'Arată intro'],
    ['Світла тема', 'Light theme', 'Jasny motyw', 'Светлая тема', 'Temă luminoasă'],
    ['Темна тема', 'Dark theme', 'Ciemny motyw', 'Тёмная тема', 'Temă întunecată'],
    ['Монтаж під біт', 'Beat-synced editing', 'Montaż do beatu', 'Монтаж под бит', 'Montaj pe beat'],
    ['Спробувати демо', 'Try the demo', 'Wypróbuj demo', 'Попробовать демо', 'Încearcă demo'],
    ['Додати пісню', 'Add song', 'Dodaj piosenkę', 'Добавить песню', 'Adaugă melodia'],
    ['Додати відео / фото', 'Add video / photo', 'Dodaj wideo / zdjęcie', 'Добавить видео / фото', 'Adaugă video / foto'],
    ['Експорт', 'Export', 'Eksport', 'Экспорт', 'Export'],
    ['Якість відео', 'Video quality', 'Jakość wideo', 'Качество видео', 'Calitatea videoului'],
    ['720p, швидше', '720p, faster', '720p, szybciej', '720p, быстрее', '720p, mai rapid'],
    ['Частота кадрів', 'Frame rate', 'Liczba klatek', 'Частота кадров', 'Cadre pe secundă'],
    ['кадрів/с', 'fps', 'kl./s', 'кадров/с', 'cadre/s'],
    ['кадрів/с, швидше', 'fps, faster', 'kl./s, szybciej', 'кадров/с, быстрее', 'cadre/s, mai rapid'],
    ['ще приблизно', 'time left: about', 'zostało około', 'ещё примерно', 'mai rămân cam'],
    ['Готую відео…', 'Preparing the video…', 'Przygotowuję wideo…', 'Готовлю видео…', 'Pregătesc videoul…'],
    ['Складаю файл…', 'Putting the file together…', 'Składam plik…', 'Собираю файл…', 'Asamblez fișierul…'],
    ['Зупиняю…', 'Stopping…', 'Zatrzymuję…', 'Останавливаю…', 'Opresc…'],
    ['Експорт скасовано', 'Export cancelled', 'Eksport anulowany', 'Экспорт отменён', 'Export anulat'],
    ['Не закривай сторінку, поки робиться відео', 'Keep the page open while the video is being made', 'Nie zamykaj strony, dopóki powstaje wideo', 'Не закрывай страницу, пока делается видео', 'Nu închide pagina cât timp se creează videoul'],
    ['Цей браузер не вміє робити відео покадрово, тому йде запис наживо зі звичайною якістю. Не згортай вікно.', 'This browser cannot make the video frame by frame, so it is recorded live in standard quality. Do not minimize the window.', 'Ta przeglądarka nie potrafi tworzyć wideo klatka po klatce, więc trwa nagrywanie na żywo w standardowej jakości. Nie minimalizuj okna.', 'Этот браузер не умеет делать видео покадрово, поэтому идёт запись вживую в обычном качестве. Не сворачивай окно.', 'Acest browser nu poate crea videoul cadru cu cadru, așa că se înregistrează live la calitate standard. Nu minimiza fereastra.'],
    ['Запис перервано, бо вікно згорнули. Запусти ще раз.', 'Recording stopped because the window was minimized. Start it again.', 'Nagrywanie przerwano, bo okno zostało zminimalizowane. Uruchom ponownie.', 'Запись прервана, потому что окно свернули. Запусти ещё раз.', 'Înregistrarea s-a întrerupt pentru că fereastra a fost minimizată. Pornește din nou.'],
    ['Не вистачило пам\'яті. Вибери 720p або коротший шматок.', 'Not enough memory. Choose 720p or a shorter excerpt.', 'Zabrakło pamięci. Wybierz 720p albo krótszy fragment.', 'Не хватило памяти. Выбери 720p или кусок покороче.', 'Memorie insuficientă. Alege 720p sau un fragment mai scurt.'],
    ['Не вдалося зробити відео:', 'Could not make the video:', 'Nie udało się zrobić wideo:', 'Не удалось сделать видео:', 'Nu s-a putut crea videoul:'],
    ['Спробуй 720p або 30 кадрів/с.', 'Try 720p or 30 fps.', 'Spróbuj 720p lub 30 kl./s.', 'Попробуй 720p или 30 кадров/с.', 'Încearcă 720p sau 30 cadre/s.'],
    ['Експорт…', 'Exporting…', 'Eksport…', 'Экспорт…', 'Se exportă…'],
    ['Де різати', 'Where to cut', 'Gdzie ciąć', 'Где резать', 'Unde tăiem'],
    ['Удари в звуці', 'Beats in audio', 'Uderzenia w dźwięku', 'Удары в звуке', 'Bătăi în sunet'],
    ['У біт', 'On the beat', 'W bit', 'В бит', 'Pe beat'],
    ['Посунути біт', 'Shift the beat', 'Przesuń bit', 'Сдвинуть бит', 'Mută beatul'],
    ['Якщо програма рахує не з того удару, посунь зміну кадрів на пів удару', 'If the app counts from the wrong beat, move the cuts by half a beat', 'Jeśli program liczy od złego uderzenia, przesuń cięcia o pół uderzenia', 'Если программа считает не с того удара, сдвинь смену кадров на полудара', 'Dacă programul numără de la bătaia greșită, mută tăieturile cu o jumătate de bătaie'],
    ['На пів удару раніше', 'Half a beat earlier', 'O pół uderzenia wcześniej', 'На полудара раньше', 'Cu o jumătate de bătaie mai devreme'],
    ['На пів удару пізніше', 'Half a beat later', 'O pół uderzenia później', 'На полудара позже', 'Cu o jumătate de bătaie mai târziu'],
    ['Шукаю біт:', 'Finding the beat:', 'Szukam bitu:', 'Ищу бит:', 'Caut beatul:'],
    ['Зміна кадру', 'Frame change', 'Zmiana klatki', 'Смена кадра', 'Schimbare cadru'],
    ['Кожен', 'Every', 'Każde', 'Каждый', 'Fiecare'],
    ['Кожен 2-й', 'Every 2nd', 'Co 2.', 'Каждый 2-й', 'La al 2-lea'],
    ['Кожен 4-й', 'Every 4th', 'Co 4.', 'Каждый 4-й', 'La al 4-lea'],
    ['Кожен 8-й', 'Every 8th', 'Co 8.', 'Каждый 8-й', 'La al 8-lea'],
    ['Нарізка відео', 'Video slicing', 'Cięcie wideo', 'Нарезка видео', 'Tăiere video'],
    ['Вимк.', 'Off', 'Wył.', 'Выкл.', 'Oprit'],
    ['По порядку', 'In order', 'Po kolei', 'По порядку', 'În ordine'],
    ['Вперемішку', 'Shuffled', 'Losowo', 'Вперемешку', 'Amestecat'],
    ['Одне відео ділиться на частини за кількістю кадрів, кожен кадр показує свій фрагмент', 'One video is split into parts by the number of frames, each frame shows its own fragment', 'Jedno wideo jest dzielone na części wg liczby klatek, każda klatka pokazuje swój fragment', 'Одно видео делится на части по числу кадров, каждый кадр показывает свой фрагмент', 'Un video se împarte în părți după numărul de cadre, fiecare cadru arată fragmentul său'],
    ['Чутливість до ударів', 'Beat sensitivity', 'Czułość na uderzenia', 'Чувствительность к ударам', 'Sensibilitate la bătăi'],
    ['Формат', 'Format', 'Format', 'Формат', 'Format'],
    ['Ефекти на ударі', 'Effects on beat', 'Efekty na uderzeniu', 'Эффекты на ударе', 'Efecte pe bătaie'],
    ['Зум', 'Zoom', 'Zoom', 'Зум', 'Zoom'],
    ['Спалах', 'Flash', 'Błysk', 'Вспышка', 'Bliț'],
    ['Тряска', 'Shake', 'Trzęsienie', 'Тряска', 'Scuturare'],
    ['Червоний тон', 'Red tint', 'Czerwony odcień', 'Красный тон', 'Ton roșu'],
    ['Глітч', 'Glitch', 'Glitch', 'Глитч', 'Glitch'],
    ['Дзеркало', 'Mirror', 'Lustro', 'Зеркало', 'Oglindă'],
    ['Підпис на відео', 'Caption on video', 'Napis na wideo', 'Подпись на видео', 'Text pe video'],
    ['Назва треку або лейбл', 'Track title or label', 'Tytuł utworu lub wytwórnia', 'Название трека или лейбл', 'Titlul piesei sau label'],
    ['Перемішати кліпи', 'Shuffle clips', 'Pomieszaj klipy', 'Перемешать клипы', 'Amestecă clipurile'],
    ['Додай пісню та кліпи', 'Add a song and clips', 'Dodaj piosenkę i klipy', 'Добавь песню и клипы', 'Adaugă melodia și clipuri'],
    ['Кліпи', 'Clips', 'Klipy', 'Клипы', 'Clipuri'],
    ['Перетягни, щоб змінити порядок · кинь кліп на кадр внизу, щоб поставити його туди', 'Drag to reorder · drop a clip on a frame below to put it there', 'Przeciągnij, aby zmienić kolejność · upuść klip na klatkę poniżej, aby go tam wstawić', 'Перетащи, чтобы изменить порядок · брось клип на кадр внизу, чтобы поставить его туда', 'Trage pentru a schimba ordinea · pune un clip pe un cadru de jos'],
    ['Таймлайн', 'Timeline', 'Oś czasu', 'Таймлайн', 'Cronologie'],
    ['пісню ще не додано', 'no song added yet', 'nie dodano jeszcze piosenki', 'песня ещё не добавлена', 'melodia nu a fost adăugată'],
    ['Кадри на таймлайні можна міняти місцями перетягуванням', 'Frames on the timeline can be swapped by dragging', 'Klatki na osi czasu można zamieniać przeciąganiem', 'Кадры на таймлайне можно менять местами перетаскиванием', 'Cadrele se pot schimba între ele prin tragere'],
    ['Шматок треку', 'Track excerpt', 'Fragment utworu', 'Кусок трека', 'Fragment din piesă'],
    ['Клікни, щоб поставити шматок сюди', 'Click to place the excerpt here', 'Kliknij, aby umieścić fragment tutaj', 'Кликни, чтобы поставить кусок сюда', 'Click pentru a pune fragmentul aici'],
    ['Початок шматка треку', 'Start of the track excerpt', 'Początek fragmentu utworu', 'Начало куска трека', 'Începutul fragmentului'],
    ['Довжина шматка', 'Excerpt length', 'Długość fragmentu', 'Длина куска', 'Lungimea fragmentului'],
    ['Весь трек', 'Whole track', 'Cały utwór', 'Весь трек', 'Toată piesa'],
    ['10 с', '10 s', '10 s', '10 с', '10 s'], ['15 с', '15 s', '15 s', '15 с', '15 s'], ['20 с', '20 s', '20 s', '20 с', '20 s'],
    ['30 с', '30 s', '30 s', '30 с', '30 s'], ['45 с', '45 s', '45 s', '45 с', '45 s'], ['60 с', '60 s', '60 s', '60 с', '60 s'],
    ['Віддалити', 'Zoom out', 'Oddal', 'Отдалить', 'Depărtează'],
    ['Збільшити', 'Zoom in', 'Przybliż', 'Увеличить', 'Mărește'],
    ['Масштаб таймлайну', 'Timeline zoom', 'Powiększenie osi czasu', 'Масштаб таймлайна', 'Zoom cronologie'],
    ['Вмістити', 'Fit', 'Dopasuj', 'Вместить', 'Potrivește'],
    ['Розрізати тут', 'Cut here', 'Potnij tutaj', 'Разрезать здесь', 'Taie aici'],
    ['Додати червону лінію там, де стоїть курсор', 'Add a red line at the playhead', 'Dodaj czerwoną linię w miejscu kursora', 'Добавить красную линию там, где стоит курсор', 'Adaugă o linie roșie la cursor'],
    ['Видалити лінію', 'Delete line', 'Usuń linię', 'Удалить линию', 'Șterge linia'],
    ['Видалити вибрану червону лінію (Delete)', 'Delete the selected red line (Delete)', 'Usuń wybraną czerwoną linię (Delete)', 'Удалить выбранную красную линию (Delete)', 'Șterge linia roșie selectată (Delete)'],
    ['Редагувати кадр', 'Edit frame', 'Edytuj klatkę', 'Редактировать кадр', 'Editează cadrul'],
    ['Замінити кадр або вибрати шматок відео', 'Replace the frame or choose a part of the video', 'Zamień klatkę lub wybierz fragment wideo', 'Заменить кадр или выбрать кусок видео', 'Înlocuiește cadrul sau alege o parte din video'],
    ['Червона лінія: тягни, щоб пересунути · × або Delete, щоб видалити · двічі клікни по хвилі, щоб додати · Ctrl + колесо — масштаб', 'Red line: drag to move · × or Delete to remove · double-click the waveform to add · Ctrl + wheel to zoom', 'Czerwona linia: przeciągnij, aby przesunąć · × lub Delete, aby usunąć · kliknij dwukrotnie falę, aby dodać · Ctrl + kółko — powiększenie', 'Красная линия: тяни, чтобы сдвинуть · × или Delete, чтобы удалить · дважды кликни по волне, чтобы добавить · Ctrl + колесо — масштаб', 'Linie roșie: trage pentru a muta · × sau Delete pentru a șterge · dublu click pe undă pentru a adăuga · Ctrl + rotiță — zoom'],
    ['Червона лінія: тягни, щоб перемістити · Delete — видалити', 'Red line: drag to move · Delete to remove', 'Czerwona linia: przeciągnij, aby przesunąć · Delete — usuń', 'Красная линия: тяни, чтобы переместить · Delete — удалить', 'Linie roșie: trage pentru a muta · Delete — șterge'],
    ['Видалити лінію', 'Delete line', 'Usuń linię', 'Удалить линию', 'Șterge linia'],
    ['Грати / пауза', 'Play / pause', 'Odtwarzaj / pauza', 'Играть / пауза', 'Redare / pauză'],
    ['Кадр', 'Frame', 'Klatka', 'Кадр', 'Cadru'],
    ['Замінити кліпом', 'Replace with clip', 'Zamień klipem', 'Заменить клипом', 'Înlocuiește cu clip'],
    ['Додати файл…', 'Add file…', 'Dodaj plik…', 'Добавить файл…', 'Adaugă fișier…'],
    ['Скинути до авто', 'Reset to auto', 'Przywróć automat', 'Сбросить на авто', 'Resetează la automat'],
    ['Скасувати', 'Cancel', 'Anuluj', 'Отмена', 'Anulează'],
    ['Готово', 'Done', 'Gotowe', 'Готово', 'Gata'],
    ['Закрити', 'Close', 'Zamknij', 'Закрыть', 'Închide'],
    ['Завантажити відео', 'Download video', 'Pobierz wideo', 'Скачать видео', 'Descarcă video'],
    ['Початок фрагмента у відео', 'Fragment start in the video', 'Początek fragmentu w wideo', 'Начало фрагмента в видео', 'Începutul fragmentului în video'],
    ['Це фото: вибирати шматок не потрібно.', 'This is a photo: no need to choose a part.', 'To zdjęcie: nie trzeba wybierać fragmentu.', 'Это фото: выбирать кусок не нужно.', 'Aceasta este o fotografie: nu e nevoie să alegi o parte.'],
    ['Початок у відео:', 'Start in video:', 'Początek w wideo:', 'Начало в видео:', 'Început în video:'],
    ['кінець:', 'end:', 'koniec:', 'конец:', 'sfârșit:'],
    ['довжина кадру', 'frame length', 'długość klatki', 'длина кадра', 'durata cadrului'],
    ['усього', 'total', 'łącznie', 'всего', 'în total'],
    ['Не згортай вікно, поки йде запис', 'Do not minimize the window while recording', 'Nie minimalizuj okna podczas nagrywania', 'Не сворачивай окно, пока идёт запись', 'Nu minimiza fereastra cât timp se înregistrează'],
    ['Місце у відео', 'Place in video', 'Miejsce w wideo', 'Место в видео', 'Loc în video'],
    ['з', 'of', 'z', 'из', 'din'],
    ['с', 's', 's', 'с', 's'],
    ['МБ', 'MB', 'MB', 'МБ', 'MB'], ['ГБ', 'GB', 'GB', 'ГБ', 'GB'],
    ['ударів', 'beats', 'uderzeń', 'ударов', 'bătăi'],
    ['кадрів', 'frames', 'klatek', 'кадров', 'cadre'],
    ['фрагмент відео з', 'video fragment from', 'fragment wideo od', 'фрагмент видео с', 'fragment video de la'],
    ['двічі клікни, щоб редагувати', 'double-click to edit', 'kliknij dwukrotnie, aby edytować', 'дважды кликни, чтобы редактировать', 'dublu click pentru a edita'],
    ['відео', 'video', 'wideo', 'видео', 'video'],
    ['фото', 'photo', 'zdjęcie', 'фото', 'foto'],
    ['Прибрати', 'Remove', 'Usuń', 'Убрать', 'Elimină'],
    ['Демо', 'Demo', 'Demo', 'Демо', 'Demo'],
    ['Демо-трек 128 BPM', 'Demo track 128 BPM', 'Utwór demo 128 BPM', 'Демо-трек 128 BPM', 'Piesă demo 128 BPM'],
    ['Демо завантажено, натисни ▶ або «Експорт»', 'Demo loaded, press ▶ or “Export”', 'Demo wczytane, naciśnij ▶ lub „Eksport”', 'Демо загружено, нажми ▶ или «Экспорт»', 'Demo încărcat, apasă ▶ sau „Export”'],
    ['Додай пісню та відео', 'Add a song and video', 'Dodaj piosenkę i wideo', 'Добавь песню и видео', 'Adaugă melodia și video'],
    ['або натисни «Спробувати демо»', 'or press “Try the demo”', 'lub naciśnij „Wypróbuj demo”', 'или нажми «Попробовать демо»', 'sau apasă „Încearcă demo”'],
    ['Додай пісню — тут з\'явиться звукова хвиля та удари', 'Add a song: the waveform and beats will appear here', 'Dodaj piosenkę — tu pojawi się fala dźwiękowa i uderzenia', 'Добавь песню — здесь появится звуковая волна и удары', 'Adaugă o melodie: aici vor apărea unda sonoră și bătăile'],
    ['Додай хоча б одне відео або фото', 'Add at least one video or photo', 'Dodaj co najmniej jedno wideo lub zdjęcie', 'Добавь хотя бы одно видео или фото', 'Adaugă cel puțin un video sau o fotografie'],
    ['Запис вийшов порожнім, спробуй ще раз', 'The recording came out empty, try again', 'Nagranie jest puste, spróbuj ponownie', 'Запись получилась пустой, попробуй ещё раз', 'Înregistrarea a ieșit goală, încearcă din nou'],
    ['Запис відео тут недоступний', 'Video recording is not available here', 'Nagrywanie wideo jest tu niedostępne', 'Запись видео здесь недоступна', 'Înregistrarea video nu este disponibilă aici'],
    ['Не вдалося почати запис:', 'Could not start recording:', 'Nie udało się rozpocząć nagrywania:', 'Не удалось начать запись:', 'Nu s-a putut porni înregistrarea:'],
    ['Не вдалося прочитати аудіо. Спробуй MP3, WAV або M4A.', 'Could not read the audio. Try MP3, WAV or M4A.', 'Nie udało się odczytać dźwięku. Spróbuj MP3, WAV lub M4A.', 'Не удалось прочитать аудио. Попробуй MP3, WAV или M4A.', 'Nu s-a putut citi audio. Încearcă MP3, WAV sau M4A.'],
    ['Не вдалося прочитати файл:', 'Could not read the file:', 'Nie udało się odczytać pliku:', 'Не удалось прочитать файл:', 'Nu s-a putut citi fișierul:'],
    ['Немає ліній для видалення', 'No lines to delete', 'Brak linii do usunięcia', 'Нет линий для удаления', 'Nu sunt linii de șters'],
    ['Перетягни сюди відео або фото, або натисни «Додати відео / фото»', 'Drop videos or photos here, or press “Add video / photo”', 'Przeciągnij tu wideo lub zdjęcia albo naciśnij „Dodaj wideo / zdjęcie”', 'Перетащи сюда видео или фото или нажми «Добавить видео / фото»', 'Trage aici video sau foto, sau apasă „Adaugă video / foto”'],
    ['Спочатку додай пісню та кліпи', 'First add a song and clips', 'Najpierw dodaj piosenkę i klipy', 'Сначала добавь песню и клипы', 'Mai întâi adaugă melodia și clipuri'],
    ['Спочатку додай пісню (або натисни «Спробувати демо»)', 'First add a song (or press “Try the demo”)', 'Najpierw dodaj piosenkę (lub naciśnij „Wypróbuj demo”)', 'Сначала добавь песню (или нажми «Попробовать демо»)', 'Mai întâi adaugă o melodie (sau apasă „Încearcă demo”)'],
    ['Спочатку додай пісню', 'First add a song', 'Najpierw dodaj piosenkę', 'Сначала добавь песню', 'Mai întâi adaugă melodia'],
    ['Тут замало місця для нової лінії', 'Not enough room for a new line here', 'Za mało miejsca na nową linię', 'Здесь слишком мало места для новой линии', 'Prea puțin loc pentru o linie nouă aici'],
    ['Читаю пісню…', 'Reading the song…', 'Wczytuję piosenkę…', 'Читаю песню…', 'Citesc melodia…'],
    // AI tab
    ['ШІ-кузня', 'AI Forge', 'Kuźnia AI', 'ИИ-кузница', 'Fierăria AI'],
    ['Малює обкладинки та кадри на твоєму комп\'ютері. Інтернет потрібен лише для першого встановлення.', 'Draws covers and frames on your computer. Internet is only needed for the first installation.', 'Rysuje okładki i klatki na Twoim komputerze. Internet jest potrzebny tylko do pierwszej instalacji.', 'Рисует обложки и кадры на твоём компьютере. Интернет нужен только для первой установки.', 'Desenează coperte și cadre pe computerul tău. Internetul e necesar doar la prima instalare.'],
    ['Перевіряю…', 'Checking…', 'Sprawdzam…', 'Проверяю…', 'Verific…'],
    ['Потрібне встановлення', 'Installation required', 'Wymagana instalacja', 'Нужна установка', 'Necesită instalare'],
    ['Готово до роботи', 'Ready to work', 'Gotowe do pracy', 'Готово к работе', 'Gata de lucru'],
    ['Тільки в програмі', 'App only', 'Tylko w aplikacji', 'Только в программе', 'Doar în aplicație'],
    ['Встановлення ШІ', 'AI installation', 'Instalacja AI', 'Установка ИИ', 'Instalare AI'],
    ['Перевіряю відеокарту…', 'Checking the graphics card…', 'Sprawdzam kartę graficzną…', 'Проверяю видеокарту…', 'Verific placa video…'],
    ['Встановити (≈ 4 ГБ)', 'Install (≈ 4 GB)', 'Zainstaluj (≈ 4 GB)', 'Установить (≈ 4 ГБ)', 'Instalează (≈ 4 GB)'],
    ['Пауза', 'Pause', 'Pauza', 'Пауза', 'Pauză'],
    ['Програма генерації', 'Generation program', 'Program generujący', 'Программа генерации', 'Program de generare'],
    ['Модель FLUX.2 klein 4B', 'FLUX.2 klein 4B model', 'Model FLUX.2 klein 4B', 'Модель FLUX.2 klein 4B', 'Model FLUX.2 klein 4B'],
    ['Текстовий кодувальник Qwen3-4B', 'Text encoder Qwen3-4B', 'Koder tekstu Qwen3-4B', 'Текстовый кодировщик Qwen3-4B', 'Encoder de text Qwen3-4B'],
    ['Текстовий кодувальник', 'Text encoder', 'Koder tekstu', 'Текстовый кодировщик', 'Encoder de text'],
    ['Файли качаються один раз і докачуються, якщо обірвалось. Ліцензія моделі Apache 2.0, її можна використовувати для лейбла.', 'Files download once and resume if interrupted. The model license is Apache 2.0, so it can be used for a label.', 'Pliki pobierają się raz i wznawiają po przerwaniu. Licencja modelu to Apache 2.0, można go używać dla wytwórni.', 'Файлы скачиваются один раз и докачиваются, если оборвалось. Лицензия модели Apache 2.0, её можно использовать для лейбла.', 'Fișierele se descarcă o dată și se reiau dacă se întrerup. Licența modelului este Apache 2.0, poate fi folosit pentru label.'],
    ['Що намалювати', 'What to draw', 'Co narysować', 'Что нарисовать', 'Ce să desenez'],
    ['Обкладинка треку: замок уночі, червоний місяць, кінематографічно', 'Track cover: a castle at night, red moon, cinematic', 'Okładka utworu: zamek nocą, czerwony księżyc, filmowo', 'Обложка трека: замок ночью, красная луна, кинематографично', 'Copertă piesă: castel noaptea, lună roșie, cinematic'],
    ['Обкладинка треку', 'Track cover', 'Okładka utworu', 'Обложка трека', 'Copertă piesă'],
    ['Аніме-кадр', 'Anime frame', 'Klatka anime', 'Аниме-кадр', 'Cadru anime'],
    ['Постер', 'Poster', 'Plakat', 'Постер', 'Poster'],
    ['Фон для відео', 'Video background', 'Tło do wideo', 'Фон для видео', 'Fundal pentru video'],
    ['Референси (до 4)', 'References (up to 4)', 'Referencje (do 4)', 'Референсы (до 4)', 'Referințe (până la 4)'],
    ['Референс', 'Reference', 'Referencja', 'Референс', 'Referință'],
    ['Розмір', 'Size', 'Rozmiar', 'Размер', 'Dimensiune'],
    ['Якість', 'Quality', 'Jakość', 'Качество', 'Calitate'],
    ['Швидко', 'Fast', 'Szybko', 'Быстро', 'Rapid'],
    ['Краще', 'Better', 'Lepiej', 'Лучше', 'Mai bine'],
    ['випадковий', 'random', 'losowy', 'случайный', 'aleatoriu'],
    ['Намалювати', 'Draw', 'Narysuj', 'Нарисовать', 'Desenează'],
    ['Зупинити', 'Stop', 'Zatrzymaj', 'Остановить', 'Oprește'],
    ['Тут з\'явиться картинка', 'The picture will appear here', 'Tu pojawi się obraz', 'Здесь появится картинка', 'Aici va apărea imaginea'],
    ['Додати у Монтаж', 'Add to Editor', 'Dodaj do Montażu', 'Добавить в Монтаж', 'Adaugă în Montaj'],
    ['Показати файл', 'Show file', 'Pokaż plik', 'Показать файл', 'Arată fișierul'],
    ['Малюю… перший запуск може тривати кілька хвилин', 'Drawing… the first run may take a few minutes', 'Rysuję… pierwsze uruchomienie może potrwać kilka minut', 'Рисую… первый запуск может занять несколько минут', 'Desenez… prima rulare poate dura câteva minute'],
    ['Напиши, що намалювати', 'Write what to draw', 'Napisz, co narysować', 'Напиши, что нарисовать', 'Scrie ce să desenez'],
    ['ШІ встановлено', 'AI installed', 'AI zainstalowano', 'ИИ установлен', 'AI instalat'],
    ['Картинку додано у Монтаж', 'Picture added to the Editor', 'Obraz dodano do Montażu', 'Картинка добавлена в Монтаж', 'Imaginea a fost adăugată în Montaj'],
    ['Помилка:', 'Error:', 'Błąd:', 'Ошибка:', 'Eroare:'],
    ['(натисни «Встановити» ще раз, докачає з місця зупинки)', '(press “Install” again, it will resume where it stopped)', '(naciśnij „Zainstaluj” ponownie, wznowi od miejsca przerwania)', '(нажми «Установить» ещё раз, докачает с места остановки)', '(apasă din nou „Instalează”, va continua de unde a rămas)'],
    ['У браузері ШІ не працює: запусти програму через START.bat.', 'AI does not work in a browser: start the app with START.bat.', 'AI nie działa w przeglądarce: uruchom aplikację przez START.bat.', 'В браузере ИИ не работает: запусти программу через START.bat.', 'AI nu funcționează în browser: pornește aplicația prin START.bat.'],
    ['Відеокарту NVIDIA не знайдено: ШІ працюватиме на процесорі, повільно.', 'No NVIDIA graphics card found: AI will run on the CPU, slowly.', 'Nie znaleziono karty NVIDIA: AI będzie działać na procesorze, wolno.', 'Видеокарта NVIDIA не найдена: ИИ будет работать на процессоре, медленно.', 'Nu s-a găsit placa NVIDIA: AI va rula pe procesor, lent.'],
    ['відеопам\'яті', 'video memory', 'pamięci wideo', 'видеопамяти', 'memorie video'],
    ['Малювати буде з допомогою оперативної пам\'яті, трохи повільніше, але працює.', 'It will also use system RAM, a bit slower, but it works.', 'Będzie korzystać także z pamięci RAM, trochę wolniej, ale działa.', 'Будет использовать и оперативную память, чуть медленнее, но работает.', 'Va folosi și memoria RAM, puțin mai lent, dar funcționează.'],
    ['Шукаю програму для генерації…', 'Looking for the generation program…', 'Szukam programu generującego…', 'Ищу программу для генерации…', 'Caut programul de generare…'],
    ['Шукаю файл моделі…', 'Looking for the model file…', 'Szukam pliku modelu…', 'Ищу файл модели…', 'Caut fișierul modelului…'],
    ['Розпаковую…', 'Unpacking…', 'Rozpakowuję…', 'Распаковываю…', 'Dezarhivez…'],
    ['Скасовано', 'Cancelled', 'Anulowano', 'Отменено', 'Anulat'],
    ['Вже встановлюється', 'Already installing', 'Już się instaluje', 'Уже устанавливается', 'Se instalează deja'],
    ['Вже малюю', 'Already drawing', 'Już rysuję', 'Уже рисую', 'Desenez deja'],
    ['ШІ ще не встановлено', 'AI is not installed yet', 'AI nie jest jeszcze zainstalowane', 'ИИ ещё не установлен', 'AI nu este încă instalat'],
    ['Генерація завершилась з кодом', 'Generation ended with code', 'Generowanie zakończyło się kodem', 'Генерация завершилась с кодом', 'Generarea s-a încheiat cu codul'],
    ['Не вдалося запустити:', 'Could not start:', 'Nie udało się uruchomić:', 'Не удалось запустить:', 'Nu s-a putut porni:'],
    ['Не вдалося розпакувати:', 'Could not unpack:', 'Nie udało się rozpakować:', 'Не удалось распаковать:', 'Nu s-a putut dezarhiva:'],
    ['У розпакованому архіві немає sd-cli.exe', 'There is no sd-cli.exe in the unpacked archive', 'W rozpakowanym archiwum nie ma sd-cli.exe', 'В распакованном архиве нет sd-cli.exe', 'Nu există sd-cli.exe în arhiva dezarhivată'],
    ['Не знайшов збірку для Windows у релізі', 'Could not find a Windows build in release', 'Nie znalazłem wersji dla Windows w wydaniu', 'Не нашёл сборку для Windows в релизе', 'Nu am găsit o versiune Windows în release'],
    ['Не знайшов модель Q4 у', 'Could not find a Q4 model in', 'Nie znalazłem modelu Q4 w', 'Не нашёл модель Q4 в', 'Nu am găsit un model Q4 în'],
    ['Забагато перенаправлень', 'Too many redirects', 'Zbyt wiele przekierowań', 'Слишком много перенаправлений', 'Prea multe redirecționări'],
    ['Обірвалось завантаження', 'Download was interrupted', 'Pobieranie zostało przerwane', 'Оборвалась загрузка', 'Descărcarea s-a întrerupt'],
    ['натисни «Встановити» ще раз: докачає', 'press “Install” again: it will resume', 'naciśnij „Zainstaluj” ponownie: wznowi', 'нажми «Установить» ещё раз: докачает', 'apasă din nou „Instalează”: va continua']
  ];
  const IDX = Object.fromEntries(Object.keys(LANGS).map((l, i) => [l, i]));
  // Names of the person's own files come wrapped in this invisible mark and are never translated
  const MARK = '\u2063', KEPT = /(\u2063[^\u2063]*\u2063)/;
  const keep = s => MARK + s + MARK;
  const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const maps = {}, regs = {};
  function build(l) {
    const i = IDX[l], m = new Map();
    T.forEach(r => { if (!m.has(r[0])) m.set(r[0], r[i] ?? r[1]); });
    maps[l] = m;
    const keys = [...m.keys()].sort((a, b) => b.length - a.length);
    regs[l] = new RegExp('(?<![\\p{L}\\d])(?:' + keys.map(esc).join('|') + ')(?![\\p{L}\\d])', 'gu');
  }
  Object.keys(IDX).forEach(build);

  let lang = 'uk';
  try { lang = localStorage.getItem('de-lang') || 'uk'; } catch (e) { }
  if (!IDX.hasOwnProperty(lang)) lang = 'uk';

  function tr(s) {
    if (s && s.includes(MARK)) return s.split(KEPT).map(p => p.startsWith(MARK) ? p.slice(1, -1) : tr(p)).join('');
    if (lang === 'uk' || !s || !/[А-Яа-яІіЇїЄєҐґ]/.test(s)) return s;
    const m = maps[lang], t = s.trim();
    if (m.has(t)) return s.replace(t, m.get(t));
    return s.replace(regs[lang], k => m.get(k) || k);
  }

  const ATTRS = ['placeholder', 'title', 'aria-label'];
  function doText(n) {
    if (n.__out !== undefined && n.data === n.__out) { if (n.__lang === lang) return; }
    else n.__uk = n.data;
    const out = tr(n.__uk); n.__lang = lang; n.__out = out;
    if (n.data !== out) n.data = out;
  }
  function doAttrs(el) {
    if (!el.getAttribute) return;
    const st = el.__ia || (el.__ia = {});
    ATTRS.forEach(a => {
      const v = el.getAttribute(a); if (v == null) return;
      let s = st[a];
      if (!s || v !== s.out) st[a] = s = { uk: v, out: v };
      const out = tr(s.uk); s.out = out; if (out !== v) el.setAttribute(a, out);
    });
  }
  function walk(root) {
    if (root.nodeType === 3) return doText(root);
    if (root.nodeType !== 1) return;
    if (root.closest && root.closest('[data-no-i18n]')) return;
    if (/^(SCRIPT|STYLE|IFRAME|TEXTAREA)$/.test(root.tagName)) { doAttrs(root); return; }
    doAttrs(root);
    for (let c = root.firstChild; c; c = c.nextSibling) walk(c);
  }
  const mo = new MutationObserver(list => {
    for (const r of list) {
      if (r.type === 'characterData') { if (!(r.target.parentNode && r.target.parentNode.closest && r.target.parentNode.closest('[data-no-i18n]'))) doText(r.target); }
      else if (r.type === 'attributes') doAttrs(r.target);
      else r.addedNodes.forEach(walk);
    }
  });

  function apply() {
    document.documentElement.lang = lang === 'ro' ? 'ro-MD' : lang;
    walk(document.body);
    window.dispatchEvent(new Event('langchange'));
  }
  function setLang(l) {
    if (!IDX.hasOwnProperty(l)) return;
    lang = l; try { localStorage.setItem('de-lang', l); } catch (e) { }
    apply();
  }

  function init() {
    const sel = document.getElementById('langSel');
    if (sel) {
      sel.innerHTML = '';
      Object.keys(LANGS).forEach(k => { const o = document.createElement('option'); o.value = k; o.textContent = LANGS[k]; sel.appendChild(o); });
      sel.value = lang; sel.addEventListener('change', () => setLang(sel.value));
    }
    mo.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS });
    apply();
  }
  window.I18N = { tr, keep, setLang, get lang() { return lang; } };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
