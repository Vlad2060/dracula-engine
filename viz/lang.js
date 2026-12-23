/* Visualizer languages, the same five as in the app. The Ukrainian text is the key; {0}, {1} are filled in.
   T(text, ...values) translates; put(element, text or function, ...values) also remembers it,
   so the text changes by itself when the language does. */
{
  // How to add a language: see the top of js/i18n.js
  const LANGS = { uk: 'Українська', en: 'English', pl: 'Polski', ru: 'Русский', ro: 'Moldovenească' };
  // [uk, en, pl, ru, ro]
  const ROWS = [
    ['Dracula Engine візуалізатор', 'Dracula Engine visualizer', 'Dracula Engine wizualizator', 'Dracula Engine визуализатор', 'Dracula Engine vizualizator'],
    ['Перегляд візуалізації', 'Visualization preview', 'Podgląd wizualizacji', 'Просмотр визуализации', 'Previzualizare'],
    ['Мова', 'Language', 'Język', 'Язык', 'Limba'],
    ['Грати', 'Play', 'Odtwórz', 'Играть', 'Redă'],
    ['Стоп', 'Stop', 'Stop', 'Стоп', 'Stop'],
    ['Зробити відео', 'Make video', 'Zrób wideo', 'Сделать видео', 'Creează video'],
    ['Скасувати', 'Cancel', 'Anuluj', 'Отменить', 'Anulează'],
    ['Зберегти відео', 'Save video', 'Zapisz wideo', 'Сохранить видео', 'Salvează video'],
    ['Поки що тут демо-біт. Додай свій трек, обкладинку й лого лейблу.', 'This is a demo beat for now. Add your track, cover and label logo.', 'Na razie gra tu demo. Dodaj swój utwór, okładkę i logo wytwórni.', 'Пока здесь демо-бит. Добавь свой трек, обложку и лого лейбла.', 'Deocamdată rulează un beat demo. Adaugă piesa, coperta și logoul labelului.'],
    ['Реліз', 'Release', 'Wydanie', 'Релиз', 'Lansare'],
    ['Додати трек', 'Add track', 'Dodaj utwór', 'Добавить трек', 'Adaugă piesa'],
    ['Додати обкладинку', 'Add cover', 'Dodaj okładkę', 'Добавить обложку', 'Adaugă coperta'],
    ['Замінити обкладинку', 'Replace cover', 'Zmień okładkę', 'Заменить обложку', 'Schimbă coperta'],
    ['Обкладинка, назва й артисти підставляться самі, якщо вони записані у файлі треку.', 'The cover, title and artists fill in by themselves if the track file contains them.', 'Okładka, tytuł i artyści uzupełnią się same, jeśli są zapisane w pliku utworu.', 'Обложка, название и артисты подставятся сами, если они записаны в файле трека.', 'Coperta, titlul și artiștii se completează singuri dacă sunt salvați în fișierul piesei.'],
    ['Назва', 'Title', 'Tytuł', 'Название', 'Titlu'],
    ['Артист', 'Artist', 'Artysta', 'Артист', 'Artist'],
    ['Назва треку', 'Track title', 'Tytuł utworu', 'Название трека', 'Titlul piesei'],
    ['Інтро з лого лейблу', 'Intro with label logo', 'Intro z logo wytwórni', 'Интро с лого лейбла', 'Intro cu logoul labelului'],
    ['Додати лого', 'Add logo', 'Dodaj logo', 'Добавить лого', 'Adaugă logo'],
    ['Замінити лого', 'Replace logo', 'Zmień logo', 'Заменить лого', 'Schimbă logoul'],
    ['Додати лого лейблу', 'Add label logo', 'Dodaj logo wytwórni', 'Добавить лого лейбла', 'Adaugă logoul labelului'],
    ['Прибрати лого', 'Remove logo', 'Usuń logo', 'Убрать лого', 'Elimină logoul'],
    ['Текст під лого', 'Text under the logo', 'Tekst pod logo', 'Текст под лого', 'Text sub logo'],
    ['Назва лейблу', 'Label name', 'Nazwa wytwórni', 'Название лейбла', 'Numele labelului'],
    ['Найкраще PNG з прозорим фоном. Лого виїжджає знизу, летить у камеру і на ударі відкриває візуалізацію.', 'A PNG with a transparent background works best. The logo rises from below, flies into the camera and opens the visualization on a beat.', 'Najlepiej PNG z przezroczystym tłem. Logo wyjeżdża z dołu, leci w kamerę i na uderzeniu odsłania wizualizację.', 'Лучше всего PNG с прозрачным фоном. Лого выезжает снизу, летит в камеру и на ударе открывает визуализацию.', 'Cel mai bine un PNG cu fundal transparent. Logoul urcă de jos, zboară spre cameră și deschide vizualizarea pe bătaie.'],
    ['Шматок треку', 'Track excerpt', 'Fragment utworu', 'Кусок трека', 'Fragment din piesă'],
    ['Початок', 'Start', 'Początek', 'Начало', 'Început'],
    ['Від {0} до {1}, увесь трек {2}', 'From {0} to {1}, whole track {2}', 'Od {0} do {1}, cały utwór {2}', 'От {0} до {1}, весь трек {2}', 'De la {0} la {1}, toată piesa {2}'],
    ['Чутливість до ударів', 'Beat sensitivity', 'Czułość na uderzenia', 'Чувствительность к ударам', 'Sensibilitate la bătăi'],
    ['Чутливість до ударів: знайдено {0}', 'Beat sensitivity: {0} found', 'Czułość na uderzenia: znaleziono {0}', 'Чувствительность к ударам: найдено {0}', 'Sensibilitate la bătăi: {0} găsite'],
    ['темп {0} BPM', 'tempo {0} BPM', 'tempo {0} BPM', 'темп {0} BPM', 'tempo {0} BPM'],
    ['Смуги', 'Bars', 'Paski', 'Полосы', 'Bare'],
    ['Навколо квадрата', 'Around the square', 'Wokół kwadratu', 'Вокруг квадрата', 'În jurul pătratului'],
    ['Знизу', 'At the bottom', 'Na dole', 'Снизу', 'Jos'],
    ['Без смуг', 'No bars', 'Bez pasków', 'Без полос', 'Fără bare'],
    ['З інтро', 'With intro', 'Z intro', 'С интро', 'Cu intro'],
    ['Без інтро', 'No intro', 'Bez intro', 'Без интро', 'Fără intro'],
    ['Ефекти', 'Effects', 'Efekty', 'Эффекты', 'Efecte'],
    ['Зум', 'Zoom', 'Zoom', 'Зум', 'Zoom'],
    ['Розмиття', 'Blur', 'Rozmycie', 'Размытие', 'Blur'],
    ['Ударна хвиля', 'Shockwave', 'Fala uderzeniowa', 'Ударная волна', 'Undă de șoc'],
    ['Спалах', 'Flash', 'Błysk', 'Вспышка', 'Bliț'],
    ['Іскри', 'Sparks', 'Iskry', 'Искры', 'Scântei'],
    ['Хвиля', 'Wave', 'Fala', 'Волна', 'Undă'],
    ['Тряска', 'Shake', 'Trzęsienie', 'Тряска', 'Scuturare'],
    ['Глітч', 'Glitch', 'Glitch', 'Глитч', 'Glitch'],
    ['Вимкнути всі ефекти', 'Turn off all effects', 'Wyłącz wszystkie efekty', 'Выключить все эффекты', 'Oprește toate efectele'],
    ['На що реагує картинка', 'What the picture reacts to', 'Na co reaguje obraz', 'На что реагирует картинка', 'La ce reacționează imaginea'],
    ['Бас', 'Bass', 'Bas', 'Бас', 'Bas'],
    ['Бас і клеп', 'Bass and claps', 'Bas i klaśnięcia', 'Бас и клэп', 'Bas și clap'],
    ['Увесь звук', 'Whole sound', 'Cały dźwięk', 'Весь звук', 'Tot sunetul'],
    ['Як рухається', 'How it moves', 'Jak się porusza', 'Как двигается', 'Cum se mișcă'],
    ['Різко', 'Sharp', 'Ostro', 'Резко', 'Brusc'],
    ['Звичайно', 'Normal', 'Normalnie', 'Обычно', 'Normal'],
    ['Плавно', 'Smooth', 'Płynnie', 'Плавно', 'Lin'],
    ['Сила ударів', 'Beat strength', 'Siła uderzeń', 'Сила ударов', 'Puterea bătăilor'],
    ['Фон', 'Background', 'Tło', 'Фон', 'Fundal'],
    ['Чітка обкладинка', 'Sharp cover', 'Ostra okładka', 'Чёткая обложка', 'Copertă clară'],
    ['Розмита', 'Blurred', 'Rozmyta', 'Размытая', 'Neclară'],
    ['Формат', 'Format', 'Format', 'Формат', 'Format'],
    ['720p, швидше', '720p, faster', '720p, szybciej', '720p, быстрее', '720p, mai rapid'],
    ['60 кадрів', '60 fps', '60 kl./s', '60 кадров', '60 cadre/s'],
    ['30 кадрів, швидше', '30 fps, faster', '30 kl./s, szybciej', '30 кадров, быстрее', '30 cadre/s, mai rapid'],
    ['10 с', '10 s', '10 s', '10 с', '10 s'], ['15 с', '15 s', '15 s', '15 с', '15 s'], ['30 с', '30 s', '30 s', '30 с', '30 s'], ['60 с', '60 s', '60 s', '60 с', '60 s'],
    ['Весь трек', 'Whole track', 'Cały utwór', 'Весь трек', 'Toată piesa'],
    ['Вигляд', 'Look', 'Wygląd', 'Вид', 'Aspect'],
    ['Колір', 'Colour', 'Kolor', 'Цвет', 'Culoare'],
    ['Шрифт', 'Font', 'Czcionka', 'Шрифт', 'Font'],
    ['Відео складається кадр за кадром, тому воно плавне, навіть якщо перегляд на телефоні трохи смикається. Поки воно робиться, не згортай сторінку. Трек, обкладинка й лого не покидають твій пристрій.', 'The video is built frame by frame, so it is smooth even if the preview on a phone stutters a little. Keep the page open while it is being made. The track, cover and logo never leave your device.', 'Wideo powstaje klatka po klatce, więc jest płynne, nawet jeśli podgląd na telefonie trochę się zacina. Nie zwijaj strony, dopóki się tworzy. Utwór, okładka i logo nie opuszczają twojego urządzenia.', 'Видео собирается кадр за кадром, поэтому оно плавное, даже если просмотр на телефоне немного дёргается. Пока оно делается, не сворачивай страницу. Трек, обложка и лого не покидают твоё устройство.', 'Videoul se face cadru cu cadru, deci e fluid chiar dacă previzualizarea pe telefon sacadează puțin. Nu minimiza pagina cât timp se creează. Piesa, coperta și logoul nu părăsesc dispozitivul tău.'],
    ['Записую: {0} з {1}. Не згортай сторінку.', 'Recording: {0} of {1}. Keep the page open.', 'Nagrywam: {0} z {1}. Nie zwijaj strony.', 'Записываю: {0} из {1}. Не сворачивай страницу.', 'Înregistrez: {0} din {1}. Nu minimiza pagina.'],
    ['Шукаю удари: {0}%', 'Finding beats: {0}%', 'Szukam uderzeń: {0}%', 'Ищу удары: {0}%', 'Caut bătăile: {0}%'],
    ['{0} кадрів/с', '{0} fps', '{0} kl./s', '{0} кадров/с', '{0} cadre/s'],
    ['{0} МБ', '{0} MB', '{0} MB', '{0} МБ', '{0} MB'],
    ['Готово. Переглянь відео і збережи його.', 'Done. Watch the video and save it.', 'Gotowe. Obejrzyj wideo i zapisz je.', 'Готово. Посмотри видео и сохрани его.', 'Gata. Vizionează videoul și salvează-l.'],
    ['Роблю відео: {0}%. Не згортай сторінку.', 'Making the video: {0}%. Keep the page open.', 'Tworzę wideo: {0}%. Nie zwijaj strony.', 'Делаю видео: {0}%. Не сворачивай страницу.', 'Creez videoul: {0}%. Nu minimiza pagina.'],
    ['Роблю відео: {0}%, ще приблизно {1}. Не згортай сторінку.', 'Making the video: {0}%, about {1} left. Keep the page open.', 'Tworzę wideo: {0}%, jeszcze około {1}. Nie zwijaj strony.', 'Делаю видео: {0}%, ещё примерно {1}. Не сворачивай страницу.', 'Creez videoul: {0}%, încă aproximativ {1}. Nu minimiza pagina.'],
    ['Складаю файл…', 'Putting the file together…', 'Składam plik…', 'Собираю файл…', 'Asamblez fișierul…'],
    ['Зупиняю…', 'Stopping…', 'Zatrzymuję…', 'Останавливаю…', 'Opresc…'],
    ['Запис скасовано.', 'Recording cancelled.', 'Nagrywanie anulowane.', 'Запись отменена.', 'Înregistrare anulată.'],
    ['Готую відео…', 'Preparing the video…', 'Przygotowuję wideo…', 'Готовлю видео…', 'Pregătesc videoul…'],
    ['Відео скасовано.', 'Video cancelled.', 'Wideo anulowane.', 'Видео отменено.', 'Video anulat.'],
    ['Телефону не вистачило пам’яті. Вибери 720p або коротший шматок.', 'Not enough memory. Choose 720p or a shorter excerpt.', 'Zabrakło pamięci. Wybierz 720p albo krótszy fragment.', 'Телефону не хватило памяти. Выбери 720p или кусок покороче.', 'Memorie insuficientă. Alege 720p sau un fragment mai scurt.'],
    ['Не вдалося зробити відео: {0}. Спробуй 720p або 30 кадрів.', 'Could not make the video: {0}. Try 720p or 30 fps.', 'Nie udało się zrobić wideo: {0}. Spróbuj 720p lub 30 kl./s.', 'Не удалось сделать видео: {0}. Попробуй 720p или 30 кадров.', 'Nu s-a putut crea videoul: {0}. Încearcă 720p sau 30 cadre/s.'],
    ['Цей браузер не вміє записувати відео. Відкрий сторінку в Safari або Chrome.', 'This browser cannot record video. Open the page in Safari or Chrome.', 'Ta przeglądarka nie potrafi nagrywać wideo. Otwórz stronę w Safari lub Chrome.', 'Этот браузер не умеет записывать видео. Открой страницу в Safari или Chrome.', 'Acest browser nu poate înregistra video. Deschide pagina în Safari sau Chrome.'],
    ['Запис зупинився через помилку браузера. Спробуй 720p.', 'Recording stopped because of a browser error. Try 720p.', 'Nagrywanie przerwał błąd przeglądarki. Spróbuj 720p.', 'Запись остановилась из-за ошибки браузера. Попробуй 720p.', 'Înregistrarea s-a oprit din cauza unei erori a browserului. Încearcă 720p.'],
    ['Не вдалося почати запис: {0}', 'Could not start recording: {0}', 'Nie udało się rozpocząć nagrywania: {0}', 'Не удалось начать запись: {0}', 'Înregistrarea nu a pornit: {0}'],
    ['Запис перервано, бо сторінку згорнули. Запусти ще раз.', 'Recording stopped because the page was minimized. Start it again.', 'Nagrywanie przerwano, bo strona została zwinięta. Uruchom ponownie.', 'Запись прервана, потому что страницу свернули. Запусти ещё раз.', 'Înregistrarea s-a întrerupt pentru că pagina a fost minimizată. Pornește din nou.'],
    ['Звук не запустився: {0}', 'The sound did not start: {0}', 'Dźwięk się nie uruchomił: {0}', 'Звук не запустился: {0}', 'Sunetul nu a pornit: {0}'],
    ['Читаю трек…', 'Reading the track…', 'Czytam utwór…', 'Читаю трек…', 'Citesc piesa…'],
    ['Трек готовий.', 'The track is ready.', 'Utwór gotowy.', 'Трек готов.', 'Piesa e gata.'],
    ['Взято з файлу: {0}.', 'Taken from the file: {0}.', 'Pobrano z pliku: {0}.', 'Взято из файла: {0}.', 'Preluat din fișier: {0}.'],
    ['назву', 'title', 'tytuł', 'название', 'titlul'],
    ['артистів', 'artists', 'artystów', 'артистов', 'artiștii'],
    ['обкладинку', 'cover', 'okładkę', 'обложку', 'coperta'],
    ['Перевір обкладинку.', 'Check the cover.', 'Sprawdź okładkę.', 'Проверь обложку.', 'Verifică coperta.'],
    ['Удари знайдено, шматок стоїть на дропі.', 'Beats found, the excerpt is set on the drop.', 'Uderzenia znalezione, fragment ustawiony na dropie.', 'Удары найдены, кусок стоит на дропе.', 'Bătăile au fost găsite, fragmentul e pe drop.'],
    ['Не вдалося прочитати цей файл. Спробуй MP3 або WAV.', 'Could not read this file. Try MP3 or WAV.', 'Nie udało się odczytać tego pliku. Spróbuj MP3 lub WAV.', 'Не удалось прочитать этот файл. Попробуй MP3 или WAV.', 'Fișierul nu a putut fi citit. Încearcă MP3 sau WAV.'],
    ['Посилання на трек зі Spotify', 'Spotify track link', 'Link do utworu ze Spotify', 'Ссылка на трек из Spotify', 'Link către piesa din Spotify'],
    ['Підставити', 'Fill in', 'Uzupełnij', 'Подставить', 'Completează'],
    ['Зі Spotify беруться лише дані релізу, потрібен інтернет. Сам трек додай файлом.', 'Only the release details come from Spotify, and that needs internet. Add the track itself as a file.', 'Ze Spotify pobierane są tylko dane wydania i potrzebny jest internet. Sam utwór dodaj jako plik.', 'Из Spotify берутся только данные релиза, нужен интернет. Сам трек добавь файлом.', 'Din Spotify se iau doar datele lansării și e nevoie de internet. Piesa însăși adaug-o ca fișier.'],
    ['Читаю дані зі Spotify…', 'Reading from Spotify…', 'Czytam dane ze Spotify…', 'Читаю данные из Spotify…', 'Citesc datele din Spotify…'],
    ['Взято зі Spotify: {0}.', 'Taken from Spotify: {0}.', 'Pobrano ze Spotify: {0}.', 'Взято из Spotify: {0}.', 'Luat din Spotify: {0}.'],
    ['Не вдалося взяти: {0}. Перевір і додай вручну.', 'Could not get: {0}. Check and add by hand.', 'Nie udało się pobrać: {0}. Sprawdź i dodaj ręcznie.', 'Не удалось взять: {0}. Проверь и добавь вручную.', 'Nu s-a putut lua: {0}. Verifică și adaugă manual.'],
    ['Тепер додай сам трек файлом.', 'Now add the track itself as a file.', 'Teraz dodaj sam utwór jako plik.', 'Теперь добавь сам трек файлом.', 'Acum adaugă piesa însăși ca fișier.'],
    ['Це не схоже на посилання на трек. У Spotify натисни «Поділитися», потім «Копіювати посилання на пісню».', 'This does not look like a track link. In Spotify press Share, then Copy Song Link.', 'To nie wygląda na link do utworu. W Spotify naciśnij „Udostępnij”, potem „Kopiuj link do utworu”.', 'Это не похоже на ссылку на трек. В Spotify нажми «Поделиться», затем «Копировать ссылку на трек».', 'Nu pare un link către o piesă. În Spotify apasă pe distribuire, apoi copiază linkul piesei.'],
    ['Це посилання не на трек. Відкрий у Spotify сам трек і скопіюй його посилання.', 'This link is not to a track. Open the track itself in Spotify and copy its link.', 'Ten link nie prowadzi do utworu. Otwórz w Spotify sam utwór i skopiuj jego link.', 'Это ссылка не на трек. Открой в Spotify сам трек и скопируй его ссылку.', 'Linkul nu duce la o piesă. Deschide piesa în Spotify și copiază linkul ei.'],
    ['Немає інтернету, тому Spotify недоступний. Впиши назву й артиста та додай обкладинку вручну.', 'No internet, so Spotify is unavailable. Type the title and artist and add the cover by hand.', 'Brak internetu, więc Spotify jest niedostępne. Wpisz tytuł i artystę i dodaj okładkę ręcznie.', 'Нет интернета, поэтому Spotify недоступен. Впиши название и артиста и добавь обложку вручную.', 'Nu e internet, deci Spotify nu e disponibil. Scrie titlul și artistul și adaugă coperta manual.'],
    ['Spotify не віддав дані. Перевір посилання та інтернет або впиши все вручну.', 'Spotify did not return the details. Check the link and the internet, or type everything by hand.', 'Spotify nie zwróciło danych. Sprawdź link i internet albo wpisz wszystko ręcznie.', 'Spotify не отдал данные. Проверь ссылку и интернет или впиши всё вручную.', 'Spotify nu a trimis datele. Verifică linkul și internetul sau scrie totul manual.'],
    ['Обкладинка на місці.', 'The cover is in place.', 'Okładka na miejscu.', 'Обложка на месте.', 'Coperta e la locul ei.'],
    ['Не вдалося відкрити картинку. Спробуй JPG або PNG.', 'Could not open the picture. Try JPG or PNG.', 'Nie udało się otworzyć obrazka. Spróbuj JPG lub PNG.', 'Не удалось открыть картинку. Попробуй JPG или PNG.', 'Imaginea nu s-a putut deschide. Încearcă JPG sau PNG.'],
    ['Лого додано. Натисни «Грати», щоб побачити інтро.', 'Logo added. Press Play to see the intro.', 'Logo dodane. Naciśnij „Odtwórz”, aby zobaczyć intro.', 'Лого добавлено. Нажми «Играть», чтобы увидеть интро.', 'Logo adăugat. Apasă „Redă” ca să vezi introul.'],
    ['Не вдалося відкрити лого. Спробуй PNG або JPG.', 'Could not open the logo. Try PNG or JPG.', 'Nie udało się otworzyć logo. Spróbuj PNG lub JPG.', 'Не удалось открыть лого. Попробуй PNG или JPG.', 'Logoul nu s-a putut deschide. Încearcă PNG sau JPG.'],
    ['Відео передано на збереження.', 'The video was handed over for saving.', 'Wideo przekazano do zapisania.', 'Видео передано на сохранение.', 'Videoul a fost trimis spre salvare.'],
    ['Збереження скасовано. Відео ще тут.', 'Saving cancelled. The video is still here.', 'Zapis anulowany. Wideo nadal tu jest.', 'Сохранение отменено. Видео ещё здесь.', 'Salvare anulată. Videoul e încă aici.'],
    ['Цей застосунок не вміє зберігати файли. Відкрий сторінку в браузері.', 'This app cannot save files. Open the page in a browser.', 'Ta aplikacja nie potrafi zapisywać plików. Otwórz stronę w przeglądarce.', 'Это приложение не умеет сохранять файлы. Открой страницу в браузере.', 'Această aplicație nu poate salva fișiere. Deschide pagina în browser.'],
    ['Не вдалося зберегти. Спробуй ще раз.', 'Could not save. Try again.', 'Nie udało się zapisać. Spróbuj ponownie.', 'Не удалось сохранить. Попробуй ещё раз.', 'Nu s-a putut salva. Încearcă din nou.']
  ];
  const IDX = Object.fromEntries(Object.keys(LANGS).map((l, i) => [l, i])), MAP = new Map(ROWS.map(r => [r[0], r]));
  const ATTRS = ['aria-label', 'placeholder', 'title'];
  const inside = /^#in-(\w+)/.exec(location.hash);
  let lang = 'uk';
  if (inside) lang = inside[1]; else try { lang = localStorage.getItem('de-lang') || 'uk'; } catch (e) { }
  if (!Object.hasOwn(IDX, lang)) lang = 'uk';

  const T = (s, ...v) => (MAP.get(s)?.[IDX[lang]] ?? MAP.get(s)?.[1] ?? s).replace(/\{(\d)\}/g, (_, i) => v[i]);
  const put = (el, s, ...v) => { const f = typeof s === 'function' ? s : () => T(s, ...v); el.textContent = f(); if (el.firstChild) el.firstChild._t = f; };

  /* finds the fixed texts of the page and shows everything in the current language */
  function translate() {
    document.documentElement.lang = lang; document.title = T('Dracula Engine візуалізатор');
    const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let n; n = w.nextNode();) {
      if (n.parentNode.closest('script,style,[data-no-i18n]')) continue;
      if (!n._t) { const k = n.data.trim(); if (!MAP.has(k)) continue; n._t = () => T(k); }
      const s = n._t(); if (n.data !== s) n.data = s;
    }
    for (const a of ATTRS) for (const e of document.querySelectorAll(`[${a}]`)) { const m = e._a ??= {}, k = m[a] ??= e.getAttribute(a); if (MAP.has(k)) e.setAttribute(a, T(k)); }
    /* the sample title and artist follow the language until the person types their own */
    for (const [id, k] of [['title', 'Назва треку'], ['artist', 'Артист']]) { const e = document.getElementById(id); if (e && MAP.get(k).includes(e.value)) e.value = T(k); }
    dispatchEvent(new Event('de-lang'));
  }
  function setLang(l) { if (!(l in IDX)) return; lang = l; if (!inside) try { localStorage.setItem('de-lang', l); } catch (e) { } translate(); }

  const sel = document.getElementById('lang');
  if (inside) document.documentElement.classList.add('inside');
  sel.innerHTML = Object.entries(LANGS).map(([k, n]) => `<option value="${k}">${n}</option>`).join('');
  sel.value = lang; sel.onchange = () => setLang(sel.value);
  if (inside) addEventListener('message', e => { if (e.source === parent && e.data?.deLang) setLang(e.data.deLang); });
  Object.assign(window, { T, put, translate });
}
