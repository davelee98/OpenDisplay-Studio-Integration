import type { StringsOverride } from "./i18n";
import { timeAgo } from "./time-ago";

/** Polish plural: 1 dashboard, 2–4 dashboardy, 5+ dashboardów. */
const plural = (
  count: number,
  one: string,
  few: string,
  many: string
): string => {
  if (count === 1) return one;
  const lastDigit = count % 10;
  const lastTwo = count % 100;
  const isFew =
    lastDigit >= 2 && lastDigit <= 4 && (lastTwo < 12 || lastTwo > 14);
  return isFew ? few : many;
};

/** The switch of a display. Other texts name it. */
const keepUpToDate = "Aktualizuj automatycznie";

/**
 * The Polish text of the panel. Anything missing here is shown in English, so a
 * translator can finish it without breaking anything.
 */
export const polish: StringsOverride = {
  common: {
    increase: "Zwiększ",
    decrease: "Zmniejsz",
    cancel: "Anuluj",
    close: "Zamknij",
    apply: "Zastosuj",
    applying: "Stosowanie…",
    nameTooLong: (most: number): string =>
      `Nazwa jest za długa. Może mieć najwyżej ${most} znaków.`,
    auto: "Auto",
  },

  commands: {
    group: "Zgrupuj",
    ungroup: "Rozgrupuj",
    enterGroup: "Wejdź do grupy",
    exitGroup: "Wyjdź z grupy",
    convertWidget: "Zamień na elementy…",
    saveTemplate: "Zapisz jako szablon…",
    renameTemplate: "Zmień nazwę…",
    deleteTemplate: "Usuń…",
    exportGroup: "Eksportuj jako plik",
    insertGroup: "Wstaw z pliku…",
    deselect: "Odznacz",
    copy: "Kopiuj",
    cut: "Wytnij",
    paste: "Wklej",
    pasteHere: "Wklej tutaj",
    duplicate: "Duplikuj",
    rename: "Zmień nazwę",
    save: "Zapisz dashboard",
    toggleCode: "Przełącz między projektem a ODL",
    tryDisplay: "Wypróbuj inny wyświetlacz",
    zoomIn: "Powiększ",
    zoomOut: "Pomniejsz",
    zoomReset: "Resetuj powiększenie",
    showShortcuts: "Skróty klawiszowe",
    nudge: {
      left: "Przesuń w lewo",
      right: "Przesuń w prawo",
      up: "Przesuń w górę",
      down: "Przesuń w dół",
    },
    split: {
      columns: "Obok siebie",
      rows: "Jeden nad drugim",
    },
    moveToRegion: {
      left: "Przenieś do regionu po lewej",
      right: "Przenieś do regionu po prawej",
      up: "Przenieś do regionu powyżej",
      down: "Przenieś do regionu poniżej",
    },
    undo: "Cofnij",
    redo: "Ponów",
    delete: "Usuń",
    hide: "Ukryj",
    show: "Pokaż",
    lock: "Zablokuj",
    unlock: "Odblokuj",
    bringToFront: "Przenieś na wierzch",
    sendToBack: "Przenieś pod spód",
    moveUp: "Przenieś wyżej",
    moveDown: "Przenieś niżej",
    moveUpInOrder: "Przenieś wyżej",
    moveDownInOrder: "Przenieś niżej",
    moveToStart: "Przenieś na początek",
    moveToEnd: "Przenieś na koniec",
    align: {
      left: "Wyrównaj do lewej",
      center: "Wyśrodkuj w poziomie",
      right: "Wyrównaj do prawej",
      top: "Wyrównaj do góry",
      middle: "Wyśrodkuj w pionie",
      bottom: "Wyrównaj do dołu",
    },
    distribute: {
      horizontal: "Rozmieść równo w poziomie",
      vertical: "Rozmieść równo w pionie",
    },
  },

  app: {
    deleteElementsTitle: (count: number): string =>
      `Usunąć ${count} ${plural(count, "element", "elementy", "elementów")}?`,
    deleteContainerBody:
      "To usuwa kontener i wszystko, co w nim jest. Możesz to cofnąć przyciskiem Cofnij.",
    exportFailed: "Nie udało się wyeksportować dashboardu",
    importFailed: "Nie udało się odczytać pliku",
    notADashboardFile: "To nie jest plik dashboardu",
    importStopped:
      "Dashboard nie został zaimportowany, ponieważ w międzyczasie zajęto się czymś innym. " +
      "Możesz wybrać plik ponownie.",
    fileTooNew:
      "Plik pochodzi z nowszej wersji Studio. Zaktualizuj Studio i spróbuj ponownie.",
    fileTooLarge: (size: string): string =>
      `Plik jest za duży. Może mieć najwyżej ${size}.`,
    contentTooLarge: (size: string): string =>
      `Plik zawiera za dużo danych. Zawartość może mieć najwyżej ${size}.`,
    invalidFallbackSize: (name: string) =>
      `${name}.widget.fallbackSize: szerokość i wysokość to liczby całkowite od 1 do 4096`,
    fileTooDeep: "Plik jest zbyt głęboko zagnieżdżony",
    notAJsonFile: "To nie jest plik JSON",
    notAYamlFile: "To nie jest plik YAML",
    numberNotFinite:
      "Plik zawiera liczbę, która jest za duża lub nie jest liczbą",
    fileIsBasic:
      "Plik zawiera dashboard podstawowy, a ten jest zaawansowany. Użyj przycisku Importuj na liście dashboardów, aby utworzyć z niego nowy dashboard.",
    fileIsAdvanced:
      "Plik zawiera dashboard zaawansowany, a ten jest podstawowy. Użyj przycisku Importuj na liście dashboardów, aby utworzyć z niego nowy dashboard.",
    fileHasNoMode:
      "Plik pochodzi ze starszej wersji Studio i nie podaje, dla którego edytora jest, więc nie może zastąpić dashboardu podstawowego. Użyj przycisku Importuj na liście dashboardów, aby utworzyć z niego nowy dashboard zaawansowany.",
    fileLostGrid:
      "Plik pochodzi ze starszej wersji Studio, która nie zapisywała siatki dashboardu podstawowego. Użyj przycisku Importuj na liście dashboardów, aby utworzyć z niego nowy dashboard zaawansowany.",
    addressStays:
      "Widżet sam z siebie używa adresu internetowego, więc nie można go pominąć. Zaimportuj plik jeszcze raz i zostaw ten adres albo anuluj.",
    entityDoesNotFit:
      "Wybrana encja nie pasuje do wszystkiego, co jej używa. Nic nie zaimportowano. Zaimportuj plik jeszcze raz i wybierz inną.",
    entityNotHere:
      "Wybranej encji nie ma już w Home Assistant. Nic nie zaimportowano. Zaimportuj plik jeszcze raz.",
    choiceNotInFile: "Wybór nie pasuje do pliku. Zaimportuj go jeszcze raz.",
    tooManyAddresses: (limit: number): string =>
      `Plik ma więcej różnych adresów internetowych niż ${limit}. ` +
      "Nikt nie sprawdzi aż tylu, więc nie można go zaimportować.",
    imported: (count: number): string => `Zaimportowano elementy: ${count}`,
    loading: "Ładowanie OpenDisplay Studio…",
    loadFailed: "Nie udało się załadować OpenDisplay Studio",
    createFailed: "Nie udało się utworzyć dashboardu",
    mayBeCreated:
      "Nie było odpowiedzi, więc dashboard może już być na liście. Zamknij to okno i sprawdź listę, zanim spróbujesz ponownie.",
    mayBeCreatedListOld:
      "Nie było odpowiedzi, więc dashboard może już być zapisany, a listy nie udało się wczytać. Odśwież stronę i sprawdź listę, zanim spróbujesz ponownie.",
    sendFailed: "Nie udało się wysłać dashboardu na urządzenie",
    saveUnconfirmed:
      "Nie udało się potwierdzić zapisu. Twoje zmiany nadal są tutaj. Spróbuj ponownie.",
    saveFailed: "Nie udało się zapisać dashboardu",
    layoutDoesNotFit:
      "Układ nie mieści się na wyświetlaczu. Przy tych odstępach i marginesie regiony z widżetami leżałyby zbyt daleko poza nim albo dla regionu zabrakłoby miejsca. Użyj mniejszej liczby kolumn, wierszy lub podzielonych regionów albo zmniejsz „Odstęp” lub „Margines zewnętrzny”.",
    modeIsFixed:
      "Dashboard na zawsze pozostaje podstawowy lub zaawansowany. Utwórz nowy dashboard dla drugiego edytora.",
    dashboardChanged:
      "Ten dashboard został zmieniony lub usunięty w innym miejscu. Odśwież stronę, aby zobaczyć aktualny stan.",
    newerLoaded:
      "Ten dashboard zapisano w międzyczasie w innym miejscu, więc Twojej zmiany nie zapisano. Widzisz teraz najnowszą wersję. Sprawdź ją i wprowadź zmianę jeszcze raz.",
    newerIsBroken:
      "Ten dashboard zapisano w międzyczasie w innym miejscu, więc Twojej zmiany nie zapisano. Najnowszej wersji nie można tu otworzyć. Wybierz ją, aby zobaczyć, co możesz zrobić.",
    deleteFailed: "Nie udało się usunąć dashboardu",
    renameFailed: "Nie udało się zmienić nazwy dashboardu",
    duplicateFailed: "Nie udało się zduplikować dashboardu",
    copyAsAdvancedFailed:
      "Nie udało się skopiować dashboardu jako zaawansowanego",
    settingsFailed: "Nie udało się zaktualizować ustawień dashboardu",
    previewFailed: "Nie udało się wyrenderować podglądu",
    renameEmpty: "Nazwa dashboardu nie może być pusta",
    discardChanges: "Odrzucić niezapisane zmiany w dashboardzie?",
    unsupportedPrimitive: (type: string): string =>
      `Nieobsługiwany typ prymitywu: ${type || "(pusty)"}`,
    confirmRemoval: "Potwierdź usunięcie",
    deleteElementTitle: (name: string): string => `Usunąć ${name}?`,
    deleteElementBody:
      "Element zostanie usunięty z dashboardu. Możesz go przywrócić przyciskiem Cofnij.",
    deleteElement: "Usuń element",
  },

  conflict: {
    eyebrow: "Nie zapisano",
    newerTitle: "Istnieje nowsza wersja",
    newerBody: (time: string): string =>
      `Ten dashboard zapisano w innym miejscu po tym, jak go otwarto${time && ` (${time})`}. ` +
      "Co zrobić z Twoimi zmianami?",
    brokenBody: (time: string, reason: string): string =>
      `Ten dashboard zapisano w innym miejscu po tym, jak go otwarto${time && ` (${time})`}. ` +
      `Nowszej wersji nie można tu otworzyć: ${reason}`,
    deletedTitle: "Ten dashboard został usunięty",
    deletedBody:
      "Usunięto go w innym miejscu po tym, jak go otwarto. Twoja wersja jest teraz tylko w tym oknie.",
    open: "Otwórz nowszą wersję",
    openHelp: "Twoje niezapisane zmiany zostaną utracone.",
    copy: "Zapisz moją wersję jako kopię",
    copyHelp: "Obie wersje zostaną zachowane. Dalej pracujesz w kopii.",
    copyDeletedHelp: "Z Twojej wersji powstanie nowy dashboard.",
    overwrite: "Zastąp nowszą wersję",
    overwriteHelp:
      "To, co zapisano w innym miejscu, pozostanie we wcześniejszych wersjach.",
    keepEditing: "Edytuj dalej",
    changedAgain:
      "Dashboard znów zapisano w innym miejscu, więc niczego nie zastąpiono.",
    savedAsCopy: (name: string): string => `Zapisano jako „${name}”`,
  },

  delivery: {
    delivered: "Obraz jest na wyświetlaczu",
    unconfirmed: "Wysłano. OpenDisplay nie zgłasza, czy obraz dotarł",
    asksForSources: (names: string): string =>
      `Wyświetlacz prosi o źródła dla: ${names}`,
    replacesNewer: "Zastąpi wtedy nowszy obraz na wyświetlaczu",
    reasons: {
      expired: "wyświetlacz nie obudził się na czas",
      not_delivered: "dostarczenie przez OpenDisplay nie powiodło się",
      replaced: "jego miejsce zajął nowszy obraz",
      lost: "nie ma go już w OpenDisplay, na przykład po ponownym załadowaniu",
    },
    own: {
      replaced: "Nie wysłano: nowsza wysyłka tego dashboardu zastąpiła tę",
      waiting: (until: string): string =>
        "Wyświetlacz śpi. " +
        `Obraz czeka i zostanie przesłany, gdy wyświetlacz się obudzi, najpóźniej ${until}`,
      arrived: (time: string): string =>
        `Oczekujący obraz dotarł na wyświetlacz (${time})`,
      dropped: (why: string): string =>
        `Oczekujący obraz nie dotarł na wyświetlacz: ${why}`,
      unknown: "OpenDisplay nie zgłosił, czy oczekujący obraz dotarł",
    },
    other: (name: string) => ({
      replaced: `W międzyczasie wysłano na ten wyświetlacz nowszy obraz: dashboard „${name}”`,
      waiting: (until: string): string =>
        `Dashboard „${name}” czeka na ten wyświetlacz. ` +
        `Zostanie przesłany, gdy wyświetlacz się obudzi, najpóźniej ${until}`,
      arrived: (time: string): string =>
        `Dashboard „${name}” dotarł na ten wyświetlacz (${time})`,
      dropped: (why: string): string =>
        `Dashboard „${name}” nie dotarł na ten wyświetlacz: ${why}`,
      unknown: `OpenDisplay nie zgłosił, czy dashboard „${name}” dotarł na ten wyświetlacz`,
    }),
    card: {
      replaced: "W międzyczasie wysłano na ten wyświetlacz nowszy obraz",
      waiting: (until: string): string =>
        "Karta z cyframi czeka na ten wyświetlacz. " +
        `Zostanie przesłana, gdy wyświetlacz się obudzi, najpóźniej ${until}`,
      arrived: (time: string): string =>
        `Karta z cyframi dotarła na wyświetlacz (${time})`,
      dropped: (why: string): string =>
        `Karta z cyframi nie dotarła na wyświetlacz: ${why}`,
      unknown: "OpenDisplay nie zgłosił, czy karta z cyframi dotarła",
    },
  },

  displays: {
    none: "Studio nie znalazło wyświetlacza. Dodaj swój w Home Assistant, gdzie wyświetlacze w pobliżu pojawiają się same. Będzie tutaj, gdy tylko Home Assistant raz się z nim połączy.",
    openIntegrations: "Otwórz integracje",
    /** From one display to the list. */
    back: "Wszystkie wyświetlacze",
    /** Asked before input that is not saved goes away. */
    leave: (display: string): string =>
      `Coś, co zmieniono dla ${display}, nie zostało zapisane. Wyjść mimo to?`,
    gone: (display: string): string =>
      `Wyświetlacza ${display} nie ma już w Home Assistant.`,
    goneUnsaved: (display: string): string =>
      `Wyświetlacza ${display} nie ma już w Home Assistant. ` +
      "To, co nie było dla niego zapisane, przepadło.",
    lost: (display: string): string =>
      `To, co nie było zapisane dla ${display}, przepadło.`,
    loading: "Wczytywanie wyświetlaczy…",
    loadFailed:
      "Home Assistant nie podaje teraz Studio informacji o wyświetlaczach. Studio zapyta ponownie samo.",
    unreadable:
      "Studio nie może odczytać swojego pliku z ustawieniami wyświetlaczy. Dlatego żadnego nie aktualizuje i niczego nie można tu zmienić. Plik pozostaje bez zmian. Przywróć opendisplay_studio.schedules z kopii zapasowej i uruchom ponownie Home Assistant.",
    pausesUnreadable:
      "Studio nie może odczytać swojego pliku ze wstrzymanymi wyświetlaczami. Dlatego żaden nie jest wstrzymany i żadnego nie można wstrzymać ani wznowić. Plik pozostaje bez zmian. Przywróć opendisplay_studio.pauses z kopii zapasowej i uruchom ponownie Home Assistant.",
    damaged:
      "Zapisanych ustawień tego wyświetlacza nie da się użyć, dlatego Studio go nie aktualizuje. Wybierz je ponownie.",
    /** In the list. The display itself says which ones and what to do. */
    damagedInList: "Niektórych ustawień nie można użyć",
    unreachable: "Teraz bez połączenia",
    power: {
      battery: "Bateria",
      external: "Kabel",
      unknown: "Nieznane źródło zasilania",
    },
    pause: {
      open: "Wstrzymaj aktualizacje",
      withoutEnd: "Dopóki nie wznowię",
      until: (time: string): string => `Wstrzymany do ${time}`,
      untilResumed: "Wstrzymany, dopóki nie wznowisz",
      resume: "Wznów",
      change: "Zmień",
      changePause: "Zmień wstrzymanie",
      fromNow: "Czas liczy się od teraz.",
      effect:
        "Wyświetlacz zachowuje to, co pokazuje. Nadal możesz wysyłać na niego ręcznie.",
      mayArrive: "Obraz, który jest już w drodze, może jeszcze dotrzeć.",
      limits: "Inne aplikacje, które używają OpenDisplay, nie są wstrzymane.",
      refused: "Takie wstrzymanie nie jest możliwe. Nic nie zostało zmienione.",
      afterSend: (display: string): string =>
        `Wyświetlacz ${display} jest wstrzymany. ` +
        "Ten obraz zostanie, dopóki aktualizacje nie zostaną wznowione albo nie wyślesz innego.",
      willKeep: (display: string): string =>
        `Wyświetlacz ${display} jest wstrzymany. ` +
        "Gdy wyślesz ten dashboard, i tak tam trafi i zostanie, " +
        "dopóki aktualizacje nie zostaną wznowione. " +
        "Potem Studio będzie nim aktualizować wyświetlacz.",
      kept: (display: string): string =>
        `Wyświetlacz ${display} jest wstrzymany. ` +
        "Po wznowieniu Studio będzie go aktualizować tym dashboardem. " +
        "Możesz to zmienić w ustawieniach, w części Wyświetlacze.",
    },
    dashboard: "Stały dashboard",
    choose: "Wybierz dashboard",
    noUsual: "Brak stałego dashboardu",
    noneFits:
      "Żaden dashboard nie pasuje jeszcze do tego wyświetlacza. Utwórz dla niego dashboard, ustaw go jako gotowy i zapisz.",
    sizeUnknown:
      "Home Assistant musi najpierw połączyć się z wyświetlaczem. Wtedy Studio pozna jego rozmiar i będzie wiedzieć, które dashboardy pasują.",
    draft: (name: string): string => `${name} (szkic)`,
    broken: (name: string): string => `${name} (uszkodzony)`,
    otherSize: (name: string): string => `${name} (inny rozmiar)`,
    deleted: "Usunięty dashboard",
    automatic: keepUpToDate,
    lastUpdate: "Ostatnia aktualizacja",
    never: "Jeszcze żadnej ze Studio",
    next: "Następna aktualizacja",
    whenNeeded: (longest: string): string =>
      `Gdy coś się zmieni na dashboardzie. Najdłuższy odstęp: ${longest}.`,
    more: "Więcej",
    shortest: "Najkrótszy odstęp",
    longest: "Najdłuższy odstęp",
    byDefault: (duration: string): string => `Domyślnie (${duration})`,
    intervalHelp:
      "Między dwiema aktualizacjami Studio czeka co najmniej najkrótszy odstęp. Po najdłuższym sprawdza dashboard, nawet jeśli wydaje się, że nic się nie zmieniło. Ten sam obraz nie jest wysyłany ponownie.",
    batteryWarning: (sparing: string): string =>
      `Najkrótszy odstęp poniżej ${sparing} szybciej wyczerpuje baterię.`,
    maybeBatteryWarning: (sparing: string): string =>
      "Home Assistant nie wie, skąd ten wyświetlacz ma zasilanie. " +
      `Najkrótszy odstęp poniżej ${sparing} szybciej wyczerpuje baterię.`,
    battery: {
      low: (level: number | null): string =>
        level === null ? "Słaba bateria" : `Słaba bateria (${level}%)`,
      markLabel: "Pokazuj słabą baterię",
      markHelp:
        "Mała bateria w prawym górnym rogu obrazu, od 15% w dół, aż znów będzie 20%.",
    },
    pictureSettingsDamaged: ({ isLoaded, battery }): string => {
      const problem =
        "Studio nie może użyć wszystkich zapisanych ustawień obrazów tego wyświetlacza, więc dopóki nie zapiszesz ich ponownie, nie zostawia wolnego miejsca na ramkę.";
      const pixels = isLoaded
        ? "Otwórz „Więcej”, sprawdź piksele, które zakrywa ramka,"
        : "Gdy Home Assistant połączy się z wyświetlaczem, otwórz „Więcej”, sprawdź piksele, które zakrywa ramka,";
      const mark = battery ? " i czy słaba bateria jest pokazywana," : "";
      return `${problem} ${pixels}${mark} i zapisz.`;
    },
    margins: {
      title: "Zakryte przez ramkę",
      how: "Wpisz, ile pikseli zakrywa ramka przy każdej krawędzi. Obracaj rysunek strzałkami, aż będzie wisiał tak jak Twój wyświetlacz.",
      effect:
        "Dashboardy na tym wyświetlaczu będą trochę mniejsze, aby nic nie było zakryte.",
      noAnswer:
        "Nie było odpowiedzi, więc Studio nie wie, czy to zostało zapisane. Jeśli tak, ten komunikat zniknie, gdy Home Assistant znów będzie dostępny. Jeśli zostanie, zapisz ponownie.",
      unreachable:
        "Home Assistant musi najpierw połączyć się z wyświetlaczem, zanim to zmienisz.",
      top: "Góra",
      right: "Prawo",
      bottom: "Dół",
      left: "Lewo",
      tooWide: (most: number): string =>
        `Lewo i prawo mogą mieć razem najwyżej ${most} pikseli.`,
      tooHigh: (most: number): string =>
        `Góra i dół mogą mieć razem najwyżej ${most} pikseli.`,
      refused:
        "Te piksele nie pasują do wyświetlacza. Nic nie zostało zmienione.",
      save: "Zapisz",
      saving: "Zapisywanie…",
    },
    quietHours: "Cicha pora",
    quietFrom: "Od",
    quietTo: "Do",
    quietHelp:
      "W tym czasie Studio samo nie aktualizuje wyświetlacza. To, co wyślesz Ty lub automatyzacja, i tak zostanie wysłane.",
    quietSame: "Wybierz koniec inny niż początek.",
    studioOnly: "Tylko Studio",
    studioOnlyHelp:
      "Te ograniczenia dotyczą tylko Studio. Nie wstrzymują innych aplikacji i automatyzacji, które wysyłają obraz przez OpenDisplay. Najpóźniej po najdłuższym odstępie Studio zastąpi ich obraz swoim, chyba że wyświetlacz jest wstrzymany.",
    waiting: {
      other: (name: string): string => `„${name}” czeka na ten wyświetlacz.`,
      at: (time: string): string => `Około ${time}.`,
      minimum_interval: (shortest: string): string =>
        `Wyświetlacz był niedawno aktualizowany. Najkrótszy odstęp: ${shortest}.`,
      uploading: "Inny obraz jest właśnie w drodze na wyświetlacz.",
      queued_picture:
        "Wyświetlacz śpi, a czeka na niego obraz wysłany wcześniej. Ten trafi tam najpierw.",
      automation: "Najpierw trafi tam obraz zlecony przez automatyzację.",
      quiet_hours: "Na wyświetlaczu trwa cicha pora.",
      paused: "Po wznowieniu aktualizacji.",
      other_display: "Studio najpierw aktualizuje inny wyświetlacz.",
      retry: "Ostatnia próba się nie powiodła. Studio spróbuje ponownie.",
      starting:
        "Home Assistant dopiero się uruchomił. Studio czeka, aż wszystko będzie gotowe.",
      display_unavailable:
        "Home Assistant nie ma połączenia z wyświetlaczem. Studio wznowi aktualizacje, gdy połączenie wróci.",
      display_size:
        "Dashboard już nie pasuje: wyświetlacz został obrócony lub ma inny rozmiar. Zmień dashboard albo wybierz inny.",
      dashboard_missing:
        "Dashboard został usunięty. Wyświetlacz zachowa swój obraz, dopóki nie wybierzesz innego.",
      dashboard_draft:
        "Dashboard jest szkicem. Ustaw go jako gotowy i zapisz, a Studio wznowi aktualizacje.",
      dashboard_broken:
        "Dashboard jest uszkodzony. Na liście dashboardów jest napisane, co jest nie tak.",
      unknown: "Aktualizacja czeka.",
    },
    failures: {
      display_unknown: "OpenDisplay nie zna już tego wyświetlacza.",
      display_unavailable:
        "Home Assistant nie ma teraz połączenia z wyświetlaczem, więc Studio nie wie, czy dashboard pasuje. Spróbuj ponownie, gdy połączenie wróci.",
      display_size:
        "Dashboard ma inny rozmiar niż wyświetlacz. Wybierz taki, który jest dla niego zrobiony.",
      dashboard_unknown: "Ten dashboard został usunięty.",
      dashboard_draft:
        "Ten dashboard jest szkicem. Najpierw ustaw go jako gotowy.",
      dashboard_broken: "Ten dashboard jest uszkodzony i nie można go pokazać.",
      invalid_schedule:
        "Te ustawienia do siebie nie pasują. Nic nie zostało zmienione.",
      save_unconfirmed:
        "Studio nie mogło sprawdzić, czy to zostało zapisane. Odśwież stronę, aby zobaczyć, co jest zapisane.",
    },
    sentPicture: {
      show: "Pokaż obraz",
      of: (time: string, display: string): string =>
        `Obraz z ${time} dla: ${display}`,
      picture: "Obraz w wysłanej postaci",
      loading: "Wczytywanie obrazu…",
      loadFailed: "Nie udało się wczytać obrazu.",
      tryAgain: "Spróbuj ponownie",
      resend: "Wyślij ponownie",
      exact: (display: string, time: string): string =>
        `${display} dostanie dokładnie ten obraz, z danymi z ${time}.`,
      returns: (name: string): string =>
        `„${name}” wróci przy następnej aktualizacji.`,
      unreachable:
        "Home Assistant musi najpierw połączyć się z wyświetlaczem, zanim coś wyślesz.",
      gone: "Tego obrazu już nie ma.",
      noRoom: "Tego obrazu już nie ma. Studio zachowuje tylko najnowsze.",
      restarted:
        "Tego obrazu już nie ma. Studio zachowuje obrazy tylko do ponownego uruchomienia Home Assistant.",
      /** Below the last sends, once for all of them. */
      older: {
        noRoom:
          "Starszych obrazów już nie ma. Studio zachowuje tylko najnowsze.",
        restarted:
          "Starszych obrazów już nie ma. Studio zachowuje obrazy tylko do ponownego uruchomienia Home Assistant.",
        noRoomOrRestarted:
          "Starszych obrazów już nie ma. Studio zachowuje tylko najnowsze i tylko do ponownego uruchomienia Home Assistant.",
      },
      changed:
        "W międzyczasie ponowiono próbę i jest nowszy obraz. Obejrzyj go, zanim go wyślesz.",
      notSent:
        "Nic nie wysłano. W międzyczasie ponowiono próbę i jest nowszy obraz.",
      about: (picture: string, text: string): string => `${picture}: ${text}`,
      showNewer: "Pokaż nowszy obraz",
      noAnswer:
        "Nie było odpowiedzi, więc Studio nie wie, czy obraz został wysłany. Gdy Home Assistant znów będzie dostępny, zobaczysz to w części „Ostatnio wysłane”.",
      failed: "Nie udało się wysłać obrazu.",
    },
    sends: {
      title: "Ostatnio wysłane",
      loading: "Wczytywanie ostatnio wysłanych…",
      none: "Studio jeszcze nic nie wysłało na ten wyświetlacz",
      loadFailed:
        "Home Assistant nie podaje teraz Studio, co ostatnio wysłano. Studio zapyta ponownie samo.",
      showAll: (count: number): string => `Pokaż wszystkie (${count})`,
      showFewer: "Pokaż mniej",
      card: "Karta z cyframi",
      because: (text: string, why: string): string =>
        `${text}, ponieważ ${why}`,
      sending: "Wysyłanie trwa",
      updated: "Zaktualizowano",
      sent: "Wysłano",
      asleep: "Wyświetlacz śpi i dostanie obraz, gdy się obudzi",
      unconfirmed: "OpenDisplay nie podaje, czy obraz dotarł",
      notSent: (why: string): string => `Nie wysłano: ${why}`,
      samePicture: "obraz jest taki sam",
      alreadyWaiting: "ten sam obraz już czekał na wyświetlacz",
      paused: "wyświetlacz jest wstrzymany",
      dropped: (why: string): string =>
        `Obraz nie dotarł na wyświetlacz: ${why}`,
      failed: (why: string): string => `Niepowodzenie: ${why}`,
      stopped: "Przerwano przed wysłaniem",
      stoppedBy: (why: string): string => `Przerwano przed wysłaniem: ${why}`,
      unknownResult: "Studio nie wie, co się z tym stało",
      unknownReason: "Studio nie wie dlaczego",
      saidWords: (words: string): string => `OpenDisplay podaje „${words}”`,
      tried: "Próbowano",
      waited: (since: string): string => `Obraz czekał od ${since}`,
      often: (count: number, since: string): string =>
        `${count} razy od ${since}`,
      lastBecause: (often: string, why: string): string =>
        `${often}, ostatnio dlatego, że ${why}`,
      entityChanged: (name: string): string => `zmieniła się encja ${name}`,
      anEntityChanged: "zmieniła się encja",
      ruleStarted: (name: string): string => `rozpoczęła się reguła „${name}”`,
      ruleEnded: (name: string): string => `zakończyła się reguła „${name}”`,
      resent: (time: string): string =>
        time
          ? `ktoś ponownie wysłał obraz z ${time}`
          : "ktoś ponownie wysłał wcześniejszy obraz",
      causes: {
        person: "ktoś o to poprosił",
        orientation_card: "ktoś chciał wiedzieć, gdzie wyświetlacz ma górę",
        automation: "zażądała tego automatyzacja",
        content_time: "coś na nim zależy od czasu",
        longest_interval: "minął najdłuższy odstęp",
        saved: "zapisano dashboard",
        reloaded: "ponownie wczytano widżety",
        battery_mark: "włączono lub wyłączono znacznik słabej baterii",
        start: "Studio właśnie się uruchomiło lub znalazło wyświetlacz",
        chosen: `wybrano ten dashboard lub włączono „${keepUpToDate}”`,
        returned: "wyświetlacz pokazywał wcześniej inny obraz",
        retry: "ostatnia próba się nie powiodła",
        margins: "zmieniono marginesy wyświetlacza",
        rule: "rozpoczęła się reguła",
        rule_ended: "zakończyło się to, co pokazywał tymczasowo",
      },
      failures: {
        dashboard_broken: "dashboard jest uszkodzony",
        dashboard_draft: "dashboard jest szkicem",
        dashboard_unknown: "dashboard został usunięty",
        display_changed: "wyświetlacz wymaga teraz obrazu o innym rozmiarze",
        display_failed: "OpenDisplay nie mogło wysłać obrazu",
        display_size: "dashboard ma inny rozmiar niż wyświetlacz",
        display_unavailable:
          "Home Assistant nie miał połączenia z wyświetlaczem",
        home_assistant_stopped: "Home Assistant został zatrzymany",
        not_loaded: "Studio było wyłączone",
        picture_not_read: "OpenDisplay nie mogło odczytać obrazu",
        render_failed: "Studio nie mogło narysować dashboardu",
        upload_failed:
          "nie udało się wysłać obrazu. Dziennik Home Assistant podaje dlaczego",
        upload_stopped:
          "OpenDisplay zostało w tym czasie wyłączone lub wczytane ponownie",
      },
    },
    changeFailed: "Nie udało się zmienić ustawień wyświetlacza",
    noAnswer:
      "Nie było odpowiedzi, więc Studio nie wie, czy to zostało zapisane. Gdy Home Assistant znów będzie dostępny, zobaczysz to w ustawieniach, w części Wyświetlacze.",
    noAnswerHere:
      "Nie było odpowiedzi, więc Studio nie wie, czy to zostało zapisane. Gdy Home Assistant znów będzie dostępny, będzie tu widać, co jest zapisane.",
    about: (display: string, text: string): string =>
      `Ustawienia ${display}: ${text}`,
    offer: {
      replaces: (display: string, name: string): string =>
        `Stały dashboard dla ${display} to „${name}”. Przycisk ustawi ten na jego miejsce.`,
      keep: (display: string): string =>
        `Aktualizuj ${display} tym dashboardem`,
      keepSeveral: "Aktualizuj te wyświetlacze tym dashboardem",
      ask: "Studio może wysyłać ten dashboard ponownie, gdy coś się na nim zmieni.",
      returns: (display: string, name: string): string =>
        `Stały dashboard dla ${display} to „${name}”. Wróci przy następnej aktualizacji.`,
      kept: (display: string): string =>
        `Studio aktualizuje teraz ${display} tym dashboardem. ` +
        "Możesz to zmienić w ustawieniach, w części Wyświetlacze.",
    },
    guide: {
      willKeep: (display: string): string =>
        `Gdy go wyślesz, Studio będzie też aktualizować ${display}: ` +
        "wyśle dashboard ponownie, gdy coś się na nim zmieni.",
      replaces: (display: string, name: string): string =>
        `Stały dashboard dla ${display} to „${name}”. Ten zajmie jego miejsce.`,
      mayReplace: (display: string): string =>
        `Jeśli ${display} ma inny stały dashboard, ten zajmie jego miejsce.`,
      kept: (display: string): string =>
        `Studio aktualizuje ${display} tym dashboardem. ` +
        "Możesz to zmienić w ustawieniach, w części Wyświetlacze.",
      notKept: (display: string, reason: string): string =>
        `Studio nie aktualizuje jeszcze ${display} tym dashboardem. ${reason}`,
    },
  },

  versions: {
    title: "Wcześniejsze wersje",
    hint: "Studio przechowuje 10 ostatnich zapisanych wersji. Powrót zapisuje się jako nowa wersja, więc nic nie przepada. Obrazy pokazują dane z tej chwili, a nie z tamtego czasu.",
    current: (time: string): string => `Używaną wersję zapisano ${time}.`,
    list: "Wcześniejsze wersje, od najnowszej",
    empty:
      "Nie ma jeszcze wcześniejszych wersji. Studio zachowuje jedną za każdym razem, gdy zapisujesz zmianę.",
    loading: "Wczytywanie wersji…",
    loadFailed: "Nie udało się wczytać wcześniejszych wersji",
    unreadable:
      "Nie można odczytać wcześniejszych wersji. Samego dashboardu to nie dotyczy.",
    drawing: "Rysowanie…",
    picture: (time: string): string => `Obraz wersji z ${time}`,
    noPicture: "Brak obrazu",
    noTime: "Czas nieznany",
    broken: "Nie można już jej użyć:",
    restore: "Wróć do tej wersji",
    restoreLabel: (time: string): string =>
      `Wróć do tej wersji, zapisanej ${time}`,
    restored: (time: string): string =>
      `Dashboard jest znów taki, jak zapisano go ${time}. Poprzednia wersja jest na górze listy.`,
    sameAlready: (time: string): string =>
      `Dashboard był już taki, jak zapisano go ${time}. Nic nie zmieniono.`,
    restoreFailed: "Nie udało się wrócić do tej wersji",
    notKept:
      "Nie udało się zachować wersji, która miała zostać zastąpiona, więc nic nie zmieniono. Być może w Home Assistant brakuje miejsca. Więcej informacji jest w dzienniku.",
    lost: (names: string[]): string =>
      "Zapisano, ale nie udało się zachować poprzedniej wersji: " +
      `${names.map((name) => `„${name}”`).join(", ")}. ` +
      "Nie można wrócić do poprzedniego stanu. Być może w Home Assistant brakuje miejsca. Więcej informacji jest w dzienniku.",
    changedMeanwhile:
      "Dashboard zapisano w międzyczasie w innym miejscu, więc nic nie zmieniono. Widzisz teraz najnowszą listę. Wybierz jeszcze raz.",
    discardChanges:
      "Ten dashboard jest otwarty i ma niezapisane zmiany. Zostaną utracone, jeśli wrócisz do wcześniejszej wersji. Czy mimo to wrócić?",
    close: "Zamknij",
  },

  gallery: {
    title: "Dashboardy",
    count: (count: number): string =>
      `${count} ${plural(count, "dashboard", "dashboardy", "dashboardów")}`,
    newDashboard: "Nowy dashboard",
    importDashboard: "Importuj",
    importTitle: "Utwórz nowy dashboard z pliku dashboardu",
    settings: "Ustawienia",
    addDashboard: "Dodaj dashboard",
    filters: "Filtry dashboardów",
    search: "Szukaj dashboardów",
    searchPlaceholder: "Szukaj dashboardów…",
    sort: "Sortuj",
    sortDashboards: "Sortuj dashboardy",
    sortUpdated: "Ostatnio zmieniane",
    sortName: "Nazwa A–Z",
    savedDashboards: "Zapisane dashboardy",
    noResults: "Nie znaleziono dashboardów",
    noResultsHint: "Spróbuj innego wyszukiwania.",
    updated: (date: string): string => `Zmieniono ${date}`,
    open: (name: string): string => `Otwórz dashboard ${name}`,
    actionsFor: (name: string): string => `Akcje dashboardu ${name}`,
    menuFor: (name: string): string => `Akcje dla ${name}`,
    renameField: (name: string): string => `Zmień nazwę dashboardu ${name}`,
    menu: {
      rename: "Zmień nazwę",
      duplicate: "Duplikuj",
      copyAsAdvanced: "Kopiuj jako zaawansowany",
      versions: "Wcześniejsze wersje",
      delete: "Usuń",
    },
    broken: {
      status: "Uszkodzony",
      count: (count: number): string =>
        `${count} ${plural(count, "uszkodzony", "uszkodzone", "uszkodzonych")}`,
      unnamed: "Dashboard bez nazwy",
      open: (name: string): string => `Co jest nie tak z ${name}`,
      hint: "Nie można otworzyć. Wybierz, aby zobaczyć, co możesz zrobić.",
      title: "Nie można otworzyć tego dashboardu",
      kept: "Nie pasuje już do Twoich widgetów albo do tej wersji OpenDisplay Studio. Nic nie przepadło: jest zapisany dokładnie tak, jak go zostawiono, ale nie można go wyświetlić, edytować ani wysłać.",
      reason: "Co nie pasuje:",
      recover:
        "Jeśli widget został zaktualizowany lub podmieniony, przywróć jego wcześniejszą wersję. Następnie w Ustawieniach otwórz Widgety i wybierz „Przeładuj widgety”. Dashboard wróci sam.",
      versions:
        "Możesz też wrócić do wcześniejszej wersji, która nadal działa:",
      copy: "Możesz też zapisać dokładną kopię jako kopię zapasową lub do prośby o pomoc albo usunąć dashboard. Import nie odczyta tej kopii.",
      export: "Eksportuj dokładną kopię",
    },
    deleteTitle: "Usunąć dashboard?",
    deleteBody: "oraz wszystkie jego elementy zostaną trwale usunięte.",
    deleteWarning:
      "Wcześniejsze wersje też zostaną usunięte. Tej operacji nie można cofnąć.",
    deleteAction: "Usuń dashboard",
    deleting: "Usuwanie…",
  },

  newDashboard: {
    title: "Nowy dashboard",
    subtitle: "Utwórz własne płótno OpenDisplay",
    startFrom: "Zacznij od",
    sources: "Źródło dashboardu",
    fromDevice: "Z urządzenia",
    fromDeviceHint: "Rozmiar i kolory",
    preset: "Gotowy wyświetlacz",
    presetHint: "Wybierz znany wyświetlacz",
    customSize: "Własny rozmiar",
    customSizeHint: "Ustaw rozmiar i kolory",
    device: "Urządzenie",
    display: "Wyświetlacz",
    loadingDevices: "Szukanie urządzeń OpenDisplay…",
    noDevices:
      "Nie znaleziono urządzeń OpenDisplay. Skonfiguruj integrację OpenDisplay albo zacznij od gotowego wyświetlacza.",
    deviceDetails: "Rozmiar i kolory dashboardu",
    colors: "Kolory",
    create: "Utwórz dashboard",
    previewLabel: "Podgląd wyświetlacza",
    turnLeft: "Obróć o 90° w lewo",
    turnRight: "Obróć o 90° w prawo",
    creating: "Tworzenie…",
  },

  starters: {
    title: "Zawartość",
    empty: "Pusty dashboard",
    emptyHint: "Dodaj wszystko samodzielnie.",
    loading: "Szukanie pasujących dashboardów…",
    nothingFits: "Żaden gotowy dashboard nie pasuje do tego wyświetlacza.",
    failed:
      "Nie udało się wczytać gotowych dashboardów. Możesz zacząć od pustego.",
    gone: (name: string): string =>
      `„${name}” nie pasuje do tego wyświetlacza.`,
    nameHint: (name: string): string =>
      `Bez własnej nazwy będzie się nazywać „${name}”.`,
    chooseSources: "Wybierz swoje źródła",
    sourceDoesNotFit:
      "Wybrana encja nie pasuje do wszystkiego, co jej używa. Wybierz inną.",
    sourceNotHere: "Wybranej encji nie ma już w Home Assistant. Wybierz inną.",
  },

  guide: {
    emptyTitle: "Nie ma jeszcze dashboardów",
    emptyHint: "Wybierz wyświetlacz i to, co ma pokazywać, a potem to wyślij.",
    start: "Skonfiguruj swój wyświetlacz",
    guideMe: "Krok po kroku",
    step: (step: number, count: number): string => `Krok ${step} z ${count}`,
    pickDisplay: "Wybierz swój wyświetlacz",
    pickContent: "Wybierz, co ma pokazywać",
    send: "Wyślij",
    keep: "Zapisz",
    saved: "Twój dashboard jest zapisany",
    notSent: "Zapisano, ale nie wysłano",
    maybeSent: "Zapisano i być może wysłano",
    maybeSentHint:
      "Dashboard jest zapisany, ale po wysłaniu nie było odpowiedzi. Obraz może już być w drodze. Sprawdź wyświetlacz, zanim wyślesz go ponownie.",
    maybeStored: (name: string): string =>
      `Podczas zapisywania dashboardu „${name}” nie było odpowiedzi i nic nie zostało wysłane. ` +
      "Poszukaj go na liście dashboardów. Jeśli tam jest, otwórz go i kontynuuj. Jeśli go nie ma, zacznij od nowa.",
    maybeStoredListOld: (name: string): string =>
      `Podczas zapisywania dashboardu „${name}” nie było odpowiedzi i nic nie zostało wysłane. ` +
      "Listy dashboardów też nie udało się wczytać. Odśwież stronę i sprawdź listę, zanim zaczniesz od nowa.",
    notStored: (name: string): string =>
      `Dashboard „${name}” nie został zapisany. Otwórz przewodnik, aby spróbować ponownie.`,
    reason: (reason: string): string => `Powód: ${reason}`,
    noDisplay:
      "Studio nie znalazło wyświetlacza. Dodaj swój w Home Assistant, gdzie wyświetlacze w pobliżu pojawiają się same. Potem poszukaj ponownie.",
    unavailable: (names: string): string =>
      `Home Assistant nie ma teraz połączenia z: ${names}. ` +
      "Jeśli wyświetlacz śpi, obudź go i poszukaj ponownie. " +
      "Jeśli to nie pomoże, sprawdź, co zgłasza Home Assistant.",
    openIntegrations: "Otwórz integracje",
    lookAgain: "Szukaj ponownie",
    looking: "Szukanie…",
    nothingNew: "Nie znaleziono nowego wyświetlacza.",
    found: (names: string): string => `Znaleziono: ${names}`,
    sizeHint:
      "Możesz też kontynuować bez wyświetlacza. Wybierz rozmiar, a wyświetlacz później.",
    contentFor: (display: string): string => `Dla: ${display}`,
    contentHint:
      "Obrazy pokazują przykładowe dane. Swoje wybierzesz za chwilę.",
    goesTo: (device: string): string =>
      `Trafi na ${device}. Zastąpi to, co jest teraz na wyświetlaczu.`,
    noDestination:
      "Zostanie zapisany jako szkic. Gdy będziesz mieć wyświetlacz, otwórz dashboard, wybierz wyświetlacz w ustawieniach dashboardu i naciśnij „Wyślij na urządzenie”.",
    withoutSource: (names: string): string =>
      `Nie mają jeszcze źródła i poproszą o nie na wyświetlaczu: ${names}`,
    drawing: "Rysowanie dashboardu z Twoimi danymi…",
    storing: "Zapisywanie…",
    sending: (device: string): string =>
      `Wysyłanie na ${device}. Może to potrwać kilka minut.`,
    resultOf: (name: string, result: string): string => `„${name}”: ${result}`,
    savedNotSent: (name: string, reason: string): string =>
      `Dashboard „${name}” jest zapisany, ale nie został wysłany: ${reason}`,
    actions: {
      withoutDisplay: "Kontynuuj bez wyświetlacza",
      empty: "Zacznij od pustego dashboardu",
      chooseSources: "Wybierz źródła",
      keep: "Zachowaj jako szkic",
      send: (device: string): string => `Wyślij na ${device}`,
      tryAgain: "Spróbuj ponownie",
      open: "Otwórz w edytorze",
      done: "Gotowe",
    },
  },
  dashboardSettings: {
    title: "Ustawienia dashboardu",
    subtitle:
      "„Zastosuj” wprowadza wszystkie zmiany w jednym kroku, który możesz cofnąć. " +
      "Aby zachować zmiany, wybierz „Zapisz”.",
    display: "Wyświetlacz",
    paddingTooLarge: (largest: number): string =>
      `Za duży margines zewnętrzny dla tego wyświetlacza. Wybierz najwyżej ${largest} px.`,
  },

  sending: {
    title: "Wysyłanie",
    help: "Obowiązuje, gdy Studio wysyła dashboard. Automatyzacja, która przesyła Media Source, ma własne ustawienia.",
    byDefault: "Ustawienie domyślne OpenDisplay",
    notOffered: (name: string): string =>
      `${name} (nieoferowane przez Twój OpenDisplay)`,
    ditherMode: "Dithering",
    ditherModeHelp:
      "Jak z kropek powstają kolory, których wyświetlacz nie ma. „Brak” używa najbliższego koloru. Podgląd tego nie pokazuje.",
    ditherModes: { none: "Brak", ordered: "Uporządkowany" },
    refreshMode: "Tryb odświeżania",
    refreshModeHelp:
      "„Pełny” usuwa wszystkie ślady starego obrazu. „Szybki” i „Częściowy” mniej migają, ale mogą zostawiać ślady i nie każdy wyświetlacz je obsługuje.",
    refreshModes: { full: "Pełny", fast: "Szybki", partial: "Częściowy" },
  },

  displayReview: {
    title: "Na nowym wyświetlaczu",
    subtitle:
      "Nic się jeszcze nie zmieniło. Sprawdź to, a potem wybierz „Zastosuj” lub „Wstecz”.",
    colors: {
      title: "Nowy wyświetlacz ma inne kolory",
      help: "Wybierz jego kolor dla każdego, którego nie ma. Kolory w szablonach się nie zmienią.",
    },
    outside: {
      title: "Te elementy są ucięte lub już niewidoczne",
      help: "Studio ich nie skaluje ani nie przesuwa. Możesz to zrobić po zastosowaniu zmian.",
      helpWithMoved:
        "Studio zmienia tylko elementy z następnej listy. Pozostałe możesz potem dostosować.",
    },
    cannotTell: {
      title: "Studio nie wie, które elementy są ucięte lub już niewidoczne",
      help: "Nie udało się narysować podglądu. Po zastosowaniu zmian sprawdź krawędzie.",
    },
    moved: {
      title: "Te elementy nie mogą zachować położenia lub rozmiaru",
      help: "Są za daleko poza nowym wyświetlaczem lub za duże: zostaną przysunięte lub zmniejszone.",
    },
    back: "Wstecz",
  },

  displayPicker: {
    missingDevice: "Obecny wyświetlacz, niedostępny",
    otherSize: (device: string): string =>
      `${device} ma teraz inny rozmiar, więc ten dashboard już do niego nie pasuje.`,
    useSize: (width: number, height: number): string =>
      `Użyj ${width} × ${height}`,
    misfit: "Ten dashboard nie pasuje już do swojego wyświetlacza",
    change: "Zmień wyświetlacz",
  },

  displayTrial: {
    title: "Wypróbuj na innym wyświetlaczu",
    hint: "To tylko podgląd. Twój dashboard się nie zmieni.",
    keep: "Aby zachować wyświetlacz, wybierz go w ustawieniach dashboardu.",
    drawing: "Rysowanie…",
    wrongSize: "Podaj szerokość i wysokość od 64 do 4096 pikseli.",
    colors: {
      title:
        "Kolory, których ten wyświetlacz nie ma, są pokazane jako najbliższe",
      help: "Kolory w szablonach się nie zmieniają.",
    },
    outside: {
      title: "Te elementy są na tym wyświetlaczu ucięte lub niewidoczne",
      help: "Studio ich nie skaluje ani nie przesuwa.",
      helpWithMoved: "Studio zmienia tylko elementy z następnej listy.",
    },
    cannotTell: {
      title: "Studio nie wie, które elementy są ucięte lub niewidoczne",
      help: "Sprawdź krawędzie obrazu.",
    },
    moved: {
      title:
        "Te elementy nie mogą zachować na tym wyświetlaczu położenia lub rozmiaru",
      help: "Są za daleko na zewnątrz lub za duże, więc widać je bliżej lub mniejsze.",
    },
  },

  orientation: {
    title: "Jak wisi wyświetlacz",
    start: "Sprawdź, gdzie jest góra",
    offer: (device: string): string =>
      `Studio wyśle na ${device} kartę z cyfrą w każdym rogu.`,
    replaces:
      "Karta zastąpi obraz na wyświetlaczu i pozostanie na nim, dopóki nie wyślesz dashboardu.",
    send: "Wyślij kartę",
    sendAgain: "Wyślij ponownie",
    sending: "Wysyłanie…",
    question: "Spójrz na wyświetlacz. Która cyfra jest w lewym górnym rogu?",
    asleep:
      "Jeśli wyświetlacz śpi, karta może pojawić się dopiero po kilku minutach.",
    answered:
      "Obrót jest ustawiony. Karta pozostanie na wyświetlaczu, dopóki nie wyślesz dashboardu.",
    notAvailable:
      "Wyświetlacz jest niedostępny, więc Studio nie może wysłać karty, aby sprawdzić, gdzie jest góra.",
    failed: "Nie udało się wysłać karty na wyświetlacz",
  },

  yamlFile: {
    invalid: (line: number): string =>
      `To nie jest poprawny YAML. Sprawdź wiersz ${line}.`,
    otherVersion:
      "Plik nie jest przeznaczony dla YAML 1.2, czyli wersji, którą odczytuje Studio",
    severalDocuments:
      "Plik zawiera więcej niż jeden dokument YAML. W pliku może być tylko jeden dashboard.",
    tooManyValues: "Plik zawiera zbyt wiele wartości, aby był dashboardem",
    templateWithoutQuotes: (line: number): string =>
      `Wiersz ${line} ma szablon bez cudzysłowu. Umieść tekst z {{ }} lub {% %} w cudzysłowie.`,
    repeatedKey: (line: number): string =>
      `Wiersz ${line} powtarza nazwę, która jest już użyta w tym samym miejscu`,
    keyIsNotText: (line: number): string =>
      `Wiersz ${line} ma nazwę, która nie jest tekstem. Umieść ją w cudzysłowie.`,
    tag: (line: number): string =>
      `Wiersz ${line} ma znacznik YAML (!), którego nie można użyć w pliku dashboardu`,
    reference: (line: number): string =>
      `Wiersz ${line} ma odwołanie YAML (*). Wpisz to, co ono oznacza.`,
  },

  header: {
    settings: (display: string): string => `Ustawienia dashboardu: ${display}`,
    help: "Skróty klawiszowe",
    exportDashboard: "Eksportuj",
    exportTitle: "Pobierz ten dashboard jako plik",
    exportAs: "Eksportuj jako",
    formats: { json: "Plik JSON", yaml: "Plik YAML" },
    importDashboard: "Importuj",
    importTitle: "Zastąp elementy elementami z pliku dashboardu",
    dashboards: "Dashboardy",
    name: "Nazwa dashboardu",
    view: "Widok dashboardu",
    design: "Projekt",
    yaml: "YAML",
    code: "ODL",
    setDraft: "Ustaw jako szkic",
    setReady: "Ustaw jako gotowy",
    sendToDevice: "Wyślij na urządzenie",
    sendingToDevice: "Wysyłanie…",
    save: "Zapisz",
    saving: "Zapisywanie…",
  },

  sendMenu: {
    others: "Wyślij na inne wyświetlacze",
    choose: "Wyślij na…",
    heading: "Wyślij na",
    send: (count: number): string =>
      count > 1
        ? `Wyślij na ${count} ${plural(count, "wyświetlacz", "wyświetlacze", "wyświetlaczy")}`
        : "Wyślij",
    sameWayRound:
      "Dashboard jest obrócony tak samo dla wszystkich wyświetlaczy. " +
      "Zduplikuj go dla wyświetlacza, który wisi inaczej.",
    otherColors: "Te mają inne kolory niż dashboard:",
    otherSizes: "Wyświetlaczy o innym rozmiarze nie ma na liście.",
    unavailable: (names: string): string => `Teraz nieosiągalne: ${names}`,
  },

  panels: {
    label: "Panele",
    add: "Dodaj",
    properties: "Właściwości",
    close: "Zamknij panel",
    height: "Wysokość panelu",
    edit: "Edytuj",
  },

  library: {
    containers: "Kontenery",
    container: "Kontener",
    containerHint: "Zawiera inne elementy i przesuwa je razem.",
    sections: {
      text: "Tekst",
      shapes: "Kształty",
      media: "Ikony i media",
      data: "Dane",
      debug: "Narzędzia",
    },
    collapseSection: (name: string): string => `Zwiń ${name}`,
    expandSection: (name: string): string => `Rozwiń ${name}`,
    title: "Biblioteka",
    heading: "Elementy",
    expand: "Rozwiń katalog elementów",
    collapse: "Zwiń katalog elementów",
    search: "Szukaj widżetów i prymitywów",
    searchPlaceholder: "Szukaj elementów…",
    widgets: "Widżety",
    primitives: "Prymitywy",
    insertFileHint: "Dodaje grupę lub kontener wyeksportowany z dashboardu.",
    noWidgets: "Brak pasujących widżetów",
    reloadWidgets: "Przeładuj widżety",
    userWidget: "własny",
    widgetErrors: (count: number): string =>
      `Nie udało się załadować ${count} ${plural(count, "pakietu", "pakietów", "pakietów")} widżetów`,
    widgetsReloaded: (loaded: number, failed: number): string =>
      failed === 0
        ? `Widżety przeładowane — załadowano: ${loaded}`
        : `Widżety przeładowane — załadowano: ${loaded}, błędy: ${failed}`,
    reloadFailed: "Nie udało się przeładować widżetów",
    conversionFailed:
      "Nie udało się dostosować widżetów do ich nowej wersji. Nic nie przepadło: przeładuj widżety, aby spróbować ponownie.",
    noMatches: "Brak pasujących elementów",
    entryHint: (description: string): string =>
      `${description} Kliknij lub przeciągnij, aby dodać.`,
  },

  structure: {
    position: (name: string, place: number, count: number): string =>
      `${name}: ${place} z ${count}`,
    moveTitle: (name: string): string => `Przenieść: ${name}?`,
    moveBody:
      "Te ustawienia pochodzą z YAML i nie mają znaczenia w nowym miejscu. Zostaną usunięte.",
    move: "Przenieś",
    pasteTitle: "Wkleić bez tych ustawień?",
    pasteBody:
      "Pochodzą z YAML i nie mają znaczenia w nowym miejscu. Wklejone elementy nie będą ich miały.",
    moveFailed: "Nie udało się przenieść elementu",
    pictureLate: "Obraz jest jeszcze rysowany. Spróbuj ponownie za chwilę.",
    pictureMissing:
      "Położenie elementów będzie znane dopiero, gdy obraz da się znowu narysować.",
    pasteFailed: "Nie udało się wkleić elementów",
    root: (count: number): string =>
      `Główny poziom (${count} ${plural(count, "widget", "widgety", "widgetów")})`,
    rootName: "Główny poziom",
    breadcrumb: "Edytowana grupa",
    exit: "Wyjdź",
    container: "Kontener",
    group: "Grupa",
    groupBadge: "Grupa",
    search: "Szukaj warstw",
    searchPlaceholder: "Szukaj warstw…",
    rename: "Nazwa elementu",
    collapseRow: (name: string): string => `Zwiń ${name}`,
    expandRow: (name: string): string => `Rozwiń ${name}`,
    title: "Struktura",
    heading: "Elementy",
    collapse: "Zwiń inspektor",
    empty: "Przeciągnij widżety lub prymitywy na płótno.",
    widget: "Widżet",
    reorderTitle: "Zmień kolejność warstwy",
    reorder: (name: string): string => `Zmień kolejność: ${name}`,
  },

  templates: {
    title: "Szablony",
    unnamed: "Szablon bez nazwy",
    name: "Nazwa",
    empty:
      "Nie ma jeszcze szablonów. Wybierz „Zapisz jako szablon…” w menu kontekstowym grupy.",
    unreadable:
      "Nie można odczytać szablonów. Plik pozostaje bez zmian, więc nie można zapisać " +
      "żadnego, dopóki plik nie zostanie naprawiony lub przywrócony z kopii zapasowej.",
    hint: (name, size) =>
      `${name}, ${size}. Kliknij lub przeciągnij, aby dodać kopię.`,
    actionsFor: (name) => `Działania dla szablonu „${name}”`,
    brokenTile: "Nie można użyć",
    brokenHint: (name) =>
      `Szablonu „${name}” nie można użyć. Kliknij, aby zobaczyć powód.`,
    broken: (name, reason) =>
      `Szablonu „${name}” nie można użyć: ${reason}. ` +
      "W jego menu możesz go wyeksportować jako plik lub usunąć.",
    save: {
      heading: "Zapisz jako szablon",
      body:
        "Kopia grupy trafi do biblioteki, dla każdego dashboardu. " +
        "Późniejsze zmiany w jednej nie zmienią drugiej.",
      confirm: "Zapisz",
    },
    rename: {
      heading: "Zmień nazwę szablonu",
      body: "Grupy, które są już na dashboardzie, zachowają swoją nazwę.",
      confirm: "Zmień nazwę",
    },
    delete: {
      heading: (name) => `Usunąć szablon „${name}”?`,
      body: "Tego nie można cofnąć. Dashboardy z jego kopią pozostaną bez zmian.",
      confirm: "Usuń",
    },
    saved: (name) => `Zapisano szablon „${name}”`,
    alsoSave: "Zapisz też jako szablon",
    alsoFailed: (reason) =>
      `Grupa została wstawiona, ale nie zapisano jej jako szablonu. ${reason}`,
    placeUnknown:
      "Szablon nie został zapisany, ponieważ Studio nie mogło ustalić, jak kontener " +
      "rozmieszcza grupę. Spróbuj ponownie za chwilę.",
    stopped:
      "Szablon nie został wstawiony, ponieważ zajmujesz się już czymś innym. " +
      "Możesz dodać go ponownie.",
    failures: {
      gone: "Ten szablon już nie istnieje.",
      nameExists: "Istnieje już szablon o tej nazwie. Wybierz inną.",
      nameMissing: "Wpisz nazwę, która nie jest za długa.",
      tooMany: (limit) =>
        `Może być najwyżej ${limit} szablonów. Najpierw usuń jeden.`,
      tooLarge:
        "Ta grupa jest za duża na szablon. Możesz wyeksportować ją jako plik.",
    },
  },

  groupFile: {
    eyebrow: "Wstaw z pliku",
    heading: "Wstaw grupę",
    confirm: "Wstaw",
    adjusted:
      "Grupa powstała dla większego wyświetlacza. Została zmniejszona lub przesunięta, aby zmieścić się na tym.",
    templated: {
      title: "Ustawiane przez wyrażenie",
      help: "Położenie lub rozmiar tych elementów ustala wyrażenie, więc nie zostały zmniejszone. Sprawdź je po wstawieniu grupy.",
    },
    minimum: {
      title: "Mniejsze już nie będą",
      help: "Te elementy nie mogą być tak małe jak reszta grupy. Część grupy może być ucięta.",
    },
    stopped:
      "Grupa nie została wstawiona, ponieważ w międzyczasie zajęto się czymś innym. " +
      "Możesz wybrać plik ponownie.",
    exportFailed: (name: string): string =>
      `Nie udało się wyeksportować „${name}”`,
    placeUnknown: (name: string): string =>
      `Nie wyeksportowano „${name}”, ponieważ Studio nie mogło ustalić położenia w kontenerze. ` +
      "Spróbuj ponownie za chwilę.",
    isDashboard:
      "Ten plik zawiera cały dashboard, a nie grupę. " +
      "Użyj „Importuj” na górze dashboardu albo na liście dashboardów.",
    isGroup:
      "Ten plik zawiera grupę, a nie cały dashboard. Otwórz dashboard zaawansowany i użyj " +
      "„Wstaw z pliku…” w bibliotece.",
    notAGroupFile: "To nie jest plik grupy",
    tooManyElements: (limit: number): string =>
      `Grupa ma za dużo elementów. Dashboard może mieć ich najwyżej ${limit}.`,
    tooDeep: (limit: number): string =>
      `Grupa ma za dużo kontenerów jeden w drugim. Można mieć ich najwyżej ${limit}.`,
    invalid: (reason: string): string =>
      `Nie można użyć grupy z tego pliku: ${reason}`,
  },

  conversion: {
    title: (name: string): string => `Zamienić „${name}” na elementy?`,
    becomes: (count: number): string =>
      count === 1
        ? "Powstanie grupa z jednym elementem, który można edytować."
        : `Powstanie grupa z ${count} elementami, które można edytować osobno.`,
    curve: "Krzywa zmieni się w wiele krótkich linii.",
    values: "Wartości pozostaną takie, jakie są teraz.",
    valuesWithImage:
      "Wartości pozostaną takie, jakie są teraz. " +
      "Zmienić może się jeszcze tylko obraz wczytywany z adresu.",
    keepsTemplate:
      "Wyrażenie pola „Widoczność” pozostanie, " +
      "więc grupa nadal może się pojawiać i znikać.",
    canUndo: "Możesz to cofnąć.",
    convert: "Zamień",
    preparing: "Przygotowywanie elementów…",
    noAnswer: (name: string): string =>
      `Nie było odpowiedzi, więc „${name}” pozostaje bez zmian. ` +
      "Spróbuj ponownie, gdy Home Assistant znów będzie dostępny.",
    stopped: (name: string): string =>
      `„${name}” pozostaje bez zmian, ponieważ w międzyczasie zajęto się czymś innym. ` +
      "Możesz spróbować ponownie.",
    failed: (name: string): string => `Nie udało się zamienić „${name}”`,
    changed: (name: string): string =>
      `Dashboard zmienił się w międzyczasie, więc „${name}” pozostaje bez zmian. ` +
      "Spróbuj ponownie.",
    sourcesMissing: (name: string): string =>
      `Najpierw wybierz źródła dla „${name}”. Na razie nie ma czego zamieniać.`,
    sourcesGone: (name: string, sources: string): string =>
      `Nie można zamienić „${name}”, ponieważ w Home Assistant nie ma: ${sources}. ` +
      "Najpierw wybierz inne źródła.",
    oneSourceGone: (name: string): string =>
      `Nie można zamienić „${name}”, ponieważ brakuje jednego ze źródeł. ` +
      "Najpierw wybierz inne.",
    nothing: (name: string): string =>
      `„${name}” nic teraz nie rysuje, więc nie ma czego zamieniać.`,
    tooMany: (name: string, count: string, room: string): string =>
      `Liczba elementów w „${name}”: ${count}. ` +
      `W tym dashboardzie zmieści się jeszcze: ${room}.`,
    tooSlow: (name: string, seconds: string): string =>
      `Nie zamieniono „${name}”, ponieważ trwa to dłużej niż ${seconds} s.`,
    notStorable: (name: string, reason: string): string =>
      `Nie można zamienić „${name}”. ${reason}`,
    reasons: {
      outOfRange: (
        type: string,
        field: string,
        value: string,
        minimum: string,
        maximum: string
      ): string =>
        `Pole „${field}” elementu typu „${type}” miałoby wartość ${value}. ` +
        `Dozwolony zakres: od ${minimum} do ${maximum}.`,
      invalidField: (type: string, field: string): string =>
        `Element typu „${type}” nie może zapisać pola „${field}”.`,
      unknownType: (type: string): string => `Nie ma elementu typu „${type}”.`,
      looksDifferent: "Elementy wyglądałyby inaczej.",
      elementLooksDifferent: (type: string): string =>
        `Element typu „${type}” wyglądałby inaczej.`,
      cannotBeDrawn: (type: string): string =>
        `Elementu typu „${type}” nie można narysować osobno.`,
      liveData: "Wykres nadal pokazywałby nowe dane.",
      template:
        "Wyrażenie pola „Widoczność” musi być jednym {{ … }}, bo grupa może mieć tylko takie.",
      tooDeep: (most: string): string =>
        `Największa liczba poziomów kontenerów to ${most}.`,
      otherLayout: "Kontener wokół inaczej ułożyłby wtedy swoje elementy.",
      invalidDashboard: "Dashboard z tymi elementami byłby nieprawidłowy.",
    },
  },

  inspector: {
    batteryMark: (display: string): string =>
      `${display ? `Bateria wyświetlacza ${display}` : "Bateria wyświetlacza"} jest słaba. Studio dodaje znacznik w prawym górnym rogu. ` +
      "Możesz go wyłączyć w ustawieniach, w części Wyświetlacze: otwórz tam wyświetlacz, a potem „Więcej”.",
    background: "Tło",
    backgroundEnabled: "Tło",
    backgroundFill: "Wypełnienie",
    backgroundOutline: "Obrys",
    backgroundWidth: "Grubość obrysu",
    backgroundRadius: "Promień zaokrąglenia",
    kindContainer: "Kontener",
    kindGroup: "Grupa",
    groupedChip: "Zgrupowany",
    selectedElements: (count: number): string =>
      `${count} ${plural(count, "element", "elementy", "elementów")}`,
    selectionHint:
      "Przesuwaj, ukrywaj, blokuj lub usuwaj je razem. Zgrupuj je, żeby zostały jednym elementem.",
    boundingBox: "Ramka obejmująca",
    advanced: "Zaawansowane",
    reset: "przywróć",
    resetTitle: (section: string): string => `Przywróć domyślne: ${section}`,
    changed: "Zmienione względem domyślnych",
    alignInParent: "Wyrównaj w rodzicu",
    expand: "Rozwiń inspektor",
    rail: "Warstwy",
    resize: "Zmień szerokość inspektora",
    dashboard: "Dashboard",
    dashboardHint: "Ustawienia obszaru roboczego",
    workingAreaHelp:
      "Margines wyznacza bezpieczny obszar edycji. Przyciąganie wyrównuje ruch i zmianę rozmiaru do pełnych pikseli.",
    automaticLayout:
      "Ten element jest w automatycznym układzie. Przeciągnij go na obszarze roboczym, żeby go przenieść. Rozmiar zmienisz w karcie YAML.",
    automaticSelection:
      "Zaznaczono automatyczny układ. Zaznacz jeden element, żeby zmienić jego układ, albo użyj karty YAML.",
    fullWidth: "Cała szerokość",
    fullHeight: "Cała wysokość",
    fullSideHelp:
      "Dopasowuje się, gdy obrócisz wyświetlacz lub wybierzesz inny. Margines zewnętrzny pozostaje wolny.",
    automaticInGroup:
      "Nie można zmienić rozmiaru tej grupy, bo jest w niej automatyczny układ.",
    unplaced:
      "Element jest ukryty lub nie ma ramki, więc nie można go przesunąć ani zmienić jego rozmiaru na obszarze roboczym.",
    layout: "Układ",
    widgetSettings: "Ustawienia widżetu",
    exampleData: "Dane przykładowe",
    exampleHint:
      "Dane przykładowe. Wybierz własne źródła. Do tego czasu wyświetlacz pokazuje komunikat.",
    dataSources: "Źródła danych",
    widgetNotConverted: (type: string): string =>
      `Widżet ${type} ma nową wersję. ` +
      "Możesz zmienić jego ustawienia, gdy zostanie do niej dostosowany.",
    widgetMissing: (type: string): string =>
      `Widżet ${type} nie jest zainstalowany. ` +
      "Zachowuje ustawienia i zostanie narysowany, gdy pakiet wróci.",
    appearance: "Wygląd",
    diagnostics: "Diagnostyka renderowania",
    locked: "Pozycja jest zablokowana",
    unlock: "Odblokuj",
    unlockElement: "Odblokuj pozycję elementu",
    kindWidget: "Widżet",
    kindPrimitive: "Prymityw ODL",
    subtitle: (kind: string, locked: boolean): string =>
      `${kind} · ${locked ? "pozycja zablokowana" : "edytowalny"}`,
    metrics: {
      queue: "Kolejka",
      data: "Dane",
      compile: "Kompilacja",
      render: "Renderowanie",
      encode: "Kodowanie",
      total: "Razem",
    },
  },

  layoutRules: {
    layout: "Układ",
    choices: {
      absolute: "Bezwzględny",
      row: "Wiersz",
      column: "Kolumna",
      grid: "Siatka",
      masonry: "Masonry",
    },
    help: {
      absolute: "Każdy element zostaje tam, gdzie go położysz.",
      row: "Elementy obok siebie, od lewej do prawej.",
      column: "Elementy jeden pod drugim, od góry do dołu.",
      grid: "Elementy w kolumnach, wiersz po wierszu.",
      masonry: "Elementy w kolumnach, każdy tam, gdzie najpierw jest miejsce.",
    },
    refused: (name: string, layout: string): string => {
      const names: Record<string, string> = {
        absolute: "kontenerze",
        row: "wierszu",
        column: "kolumnie",
        grid: "siatce",
        masonry: "układzie masonry",
      };
      return `Element ${name} nie może być w ${names[layout] ?? layout}.`;
    },
    refusedBecause: (field: string, label: string): string => {
      if (field === "type") return "Ten typ potrzebuje stałego miejsca.";
      if (field === "rotation") return "Element jest obrócony.";
      if (field === "visible") {
        return "Jego widoczność nie jest pojedynczym wyrażeniem.";
      }
      return `Wyrażenie ustala wartość pola ${label}.`;
    },
    notSingle: (label: string): string =>
      `Wartość pola ${label} nie jest pojedynczym wyrażeniem.`,
    groupFirst: "Najpierw go zgrupuj.",
    groupOutside: "Dodaj go poza kontenerem i tam najpierw go zgrupuj.",
    secondGrid:
      "Dashboard może mieć tylko jeden element „Debug grid”, a byłyby dwa. Najpierw usuń jeden z nich.",
    lockedContainer: (name: string): string =>
      `Kontener ${name} jest zablokowany. Odblokuj go, żeby coś do niego dodać.`,
    tooDeep: (name: string, levels: number): string =>
      `Element ${name} nie może tam być. Kontenery mają najwyżej ${levels} poziomów.`,
    groupTooDeep: (levels: number): string =>
      `Nie można zgrupować tych elementów. Kontenery mają najwyżej ${levels} poziomów.`,
    groupTooLarge:
      "Te elementy leżą za daleko od siebie. Grupa może być najwyżej dwa razy szersza i dwa razy wyższa niż wyświetlacz.",
    groupTooFar:
      "Grupa zaczynałaby się za daleko poza wyświetlaczem. Najpierw przysuń elementy bliżej.",
    ungroupedTooFar: (name: string): string =>
      `Element ${name} znalazłby się za daleko poza wyświetlaczem. ` +
      "Przesuń grupę bliżej wyświetlacza, a potem ją rozgrupuj.",
    changeFailed: "Nie udało się zmienić układu",
    looksDifferent: (names: string): string =>
      `Te elementy mogą teraz wyglądać inaczej: ${names}`,
    gap: "Odstęp",
    padding: "Margines wewnętrzny",
    gaps: "Osobne odstępy",
    rowGap: "Odstęp między wierszami",
    columnGap: "Odstęp między kolumnami",
    gapUnused: "Odstęp nie działa, bo oba odstępy mają własną wartość.",
    horizontal: "W poziomie",
    vertical: "W pionie",
    left: "Do lewej",
    center: "Środek",
    right: "Do prawej",
    top: "Do góry",
    bottom: "Do dołu",
    spread: "Rozłóż",
    stretch: "Rozciągnij",
    wrap: "Zawijaj",
    columns: "Kolumny",
    fill: "Wypełnij resztę",
    span: "Szerokość w kolumnach",
    rowSpan: "Wysokość w wierszach",
    placedByContainer:
      "O miejscu decyduje kontener. Żeby zmienić kolejność, przeciągnij element na obszarze roboczym lub w strukturze albo zaznacz go na obszarze roboczym i naciśnij klawisz strzałki.",
    limits: "Rozmiar minimalny i maksymalny",
    minWidth: "Szerokość minimalna",
    maxWidth: "Szerokość maksymalna",
    minHeight: "Wysokość minimalna",
    maxHeight: "Wysokość maksymalna",
    auto: "Auto",
    noLimit: "Bez limitu",
    unitOf: (field: string): string => `Jednostka: ${field}`,
    resetSize: (field: string): string => `Przywróć Auto: ${field}`,
    removeLimit: (field: string): string => `Usuń: ${field}`,
    custom: (value: string): string => `Własne: ${value}`,
    replaceColumns: (count: number): string =>
      `Użyj ${count} ${plural(count, "kolumny", "równych kolumn", "równych kolumn")}`,
    replacePadding: (pixels: number): string =>
      `Użyj ${pixels} px z każdej strony`,
    fromYaml: "Ustawione w YAML",
    remove: "Usuń",
    removeRule: (rule: string): string => `Usuń: ${rule}`,
    changeTitle: (name: string): string => `Zmienić układ: ${name}?`,
    changeBody:
      "Te ustawienia pochodzą z YAML i nie mają znaczenia w nowym układzie. Zostaną usunięte.",
    change: "Zmień układ",
    discarded: (name: string, rule: string, value: string): string =>
      `${name}: ${rule} ${value}`,
    rules: {
      columns: "Kolumny",
      rows: "Wiersze",
      padding: "Margines wewnętrzny",
      aspect_ratio: "Proporcje",
      grow: "Rozszerzanie",
      shrink: "Zwężanie",
      align_self: "Własne wyrównanie",
    },
  },

  expression: {
    scalingLocked: (names: string): string =>
      `Nie można zmienić rozmiaru grupy: pozycja lub rozmiar elementu ${names} zależy od wyrażenia`,
    toggleLabel: (field: string): string => `Wyrażenie dla pola: ${field}`,
    toggleTooltip: "Wyrażenie (lub wpisz {)",
    visibleLabel: "Widoczność",
    alwaysVisible: "Zawsze widoczny",
    positionLocked: (fields: string): string =>
      `Pozycję wyznacza wyrażenie (${fields})`,
    cornerFields: "Edytuj rogi",
    derivedFields: "Edytuj pozycję i rozmiar",
  },

  /** The columns and rows that elements can snap to instead of the snap size. */
  columnGrid: {
    snapTo: "Przyciąganie do",
    toPixels: "Pikseli",
    toColumns: "Kolumn",
    columns: "Kolumny",
    rows: "Wiersze",
    margin: "Margines",
    gap: "Odstęp",
    size: (width: string, height: string): string =>
      `Kolumna ma ${width} szerokości, a wiersz ${height} wysokości.`,
    noRoom:
      "Nie ma miejsca na te kolumny i wiersze. Do tego czasu elementy są przyciągane do pikseli. Wybierz ich mniej albo mniejszy margines lub odstęp.",
    help: "Kolumny leżą wewnątrz marginesu zewnętrznego. Pomagają tylko rozmieszczać elementy i nie ma ich na żadnym obrazie. Elementy w kontenerze są nadal przyciągane do pikseli. Krok przyciągania znajdziesz w: Ustawienia dashboardu → Zaawansowane ustawienia wyświetlacza.",
    snap: (columns: number, rows: number): string =>
      `Przyciąganie ${columns} × ${rows}`,
    shownTitle:
      "Zawsze pokazuj kolumny. Bez tego widać je podczas przesuwania elementu lub zmiany jego rozmiaru.",
  },

  canvas: {
    fillsDisplay:
      "Wypełnia wyświetlacz. Aby go przesunąć lub zmienić jego rozmiar, wyłącz „Cała szerokość” lub „Cała wysokość”.",
    menuLabel: "Akcje płótna",
    hiddenBy: (display: string): string =>
      display ? `Zakryte przez ramkę: ${display}` : "Zakryte przez ramkę",
    enterGroupHint: "Enter / dwuklik, aby edytować",
    rendering: "Renderowanie…",
    previewAlt: "Podgląd wyświetlacza wyrenderowany przez backend",
    hidden: "Ukryty",
    layers: (count: number): string =>
      `${count} ${plural(count, "warstwa", "warstwy", "warstw")}`,
    padding: (pixels: number): string => `Margines ${pixels}px`,
    snap: (pixels: number): string => `Przyciąganie ${pixels}px`,
    arrangeLabel: "Układ zaznaczenia",
    alignToSelection: "Wyrównuj do zaznaczenia",
    alignToParent: "Wyrównuj do kontenera lub obszaru roboczego",
    grid: "Siatka",
    gridTitle: "Pokaż punkty siatki przyciągania",
    pan: "Przesuwanie",
    panTitle:
      "Przesuwanie: kółko przesuwa widok, Ctrl + kółko zmienia powiększenie. Wyłączone: kółko zmienia powiększenie.",
    addPoint: (name: string, number: number): string =>
      `Dodaj punkt: ${name}, po punkcie ${number}`,
    pointHandle: (name: string, number: number): string =>
      `Przesuń punkt ${number}: ${name}`,
    rotateHandle: (name: string): string => `Obróć: ${name}`,
    resizeHandle: (name: string, side: string): string =>
      `Zmień rozmiar: ${name}, od strony ${side}`,
    sides: {
      nw: "północno-zachodniej",
      n: "północnej",
      ne: "północno-wschodniej",
      e: "wschodniej",
      se: "południowo-wschodniej",
      s: "południowej",
      sw: "południowo-zachodniej",
      w: "zachodniej",
    },
  },

  zoom: {
    out: "Pomniejsz",
    in: "Powiększ",
    reset: "Resetuj",
    fit: "Dopasuj",
  },

  warnings: {
    contentOverflow: {
      width: (name: string, excess: number): string =>
        `${name}: zawartość potrzebuje o ${excess} px więcej szerokości`,
      height: (name: string, excess: number): string =>
        `${name}: zawartość potrzebuje o ${excess} px więcej wysokości`,
    },
    belowMinimumSize: {
      width: (name: string, required: number, available: number): string =>
        `${name}: widżet potrzebuje ${required} px szerokości, a ma ${available} px`,
      height: (name: string, required: number, available: number): string =>
        `${name}: widżet potrzebuje ${required} px wysokości, a ma ${available} px`,
    },
    textOverflow: {
      width: (name: string, excess: number): string =>
        `${name}: tekst potrzebuje o ${excess} px więcej szerokości`,
      height: (name: string, excess: number): string =>
        `${name}: tekst potrzebuje o ${excess} px więcej wysokości`,
    },
    withDroppedParts: (text: string): string =>
      `${text}. Niektóre części nie są rysowane.`,
    elementsDropped: (name: string): string =>
      `${name}: części poza ramką nie są rysowane`,
    frameEmpty: {
      width: (name: string): string =>
        `${name}: szerokość wynosi 0 px, więc nic nie jest rysowane`,
      height: (name: string): string =>
        `${name}: wysokość wynosi 0 px, więc nic nie jest rysowane`,
    },
    widgetNotInstalled: (name: string, widget: string): string =>
      `${name}: widżet ${widget} nie jest zainstalowany`,
    widgetSlow: (name: string, budget: number): string =>
      `${name}: rysowanie widżetu trwało dłużej niż ${budget} ms`,
    widgetFailed: (name: string, message: string): string =>
      `${name}: nie udało się narysować widżetu. ${message}`,
    elementFailed: (name: string, message: string): string =>
      `${name}: pominięto, bo nie można tego narysować. ${message}`,
    fontNotInstalled: (
      name: string,
      font: string,
      replacement: string
    ): string =>
      `${name}: czcionka ${font} nie jest zainstalowana, więc użyto ${replacement}`,
    sourceFailedWithOldData: (
      source: string,
      message: string,
      age: number
    ): string =>
      `${source}: ${message}, pokazano dane odczytane ${timeAgo(age, "pl")}`,
    imageFailed: (url: string, message: string): string =>
      `Obraz ${url}: ${message}`,
    recorderNotRunning: "Wykres historii: rejestrator nie działa",
    historyEmpty: (entities: string): string =>
      `Wykres historii: brak historii liczbowej dla ${entities}`,
    historyFailed: (message: string): string =>
      `Pominięto wykresy historii: ${message}`,
    unknown: (name: string | undefined, code: string): string =>
      name
        ? `${name}: nieznana wskazówka ${code}`
        : `Nieznana wskazówka ${code}`,
    several: (count: number): string =>
      `Wskazówki dotyczące tego dashboardu: ${count}. Lista jest w widoku kodu.`,
    count: (count: number): string => `Wskazówki: ${count}`,
  },

  code: {
    eyebrow: "Wygenerowany wynik",
    title: "Wygenerowany YAML ODL",
    description: "Wynik tylko do odczytu, wygenerowany z bieżącego dashboardu.",
    copyLabel: "Kopiuj wygenerowany YAML ODL",
    yaml: "Wygenerowany YAML ODL",
    copy: {
      idle: "Kopiuj YAML",
      copied: "Skopiowano",
      failed: "Nie udało się skopiować",
    },
    status: {
      copied: "YAML skopiowany do schowka",
      failed: "Brak dostępu do schowka",
    },
    automaticLayout:
      "Pozycje odpowiadają bieżącemu układowi. Aby układ nadal dopasowywał się automatycznie, użyj YAML dashboardu lub źródła multimediów.",
  },

  yaml: {
    eyebrow: "Wszystkie ustawienia",
    title: "YAML dashboardu",
    description:
      "Zmień dowolne ustawienie tego dashboardu. „Zastosuj” aktualizuje projekt w jednym kroku, który możesz cofnąć. Zapis pozostaje osobną czynnością. Komentarze nie są zachowywane.",
    text: "YAML dashboardu",
    pending: "Twoje zmiany nie są jeszcze zastosowane.",
    leaveTitle: "Zastosować zmiany w YAML?",
    leaveBody: "Dashboard nie zawiera jeszcze zmian wprowadzonych w jego YAML.",
    discard: "Odrzuć zmiany",
    reviewTitle: "Sprawdź nowe adresy internetowe",
    displayUnlinked:
      "Ten dashboard nie jest już połączony ze swoim wyświetlaczem, ponieważ zmienił się rozmiar.",
    addressStays:
      "Widżet sam z siebie używa adresu internetowego, więc nie można go pominąć. Zastosuj zmiany jeszcze raz i zostaw ten adres albo zmień widżet.",
  },

  fields: {
    anchor: "Kotwica",
    name: "Nazwa dashboardu",
    language: "Język",
    timeFormat: "Format czasu",
    hours24: "24 godziny",
    hours12: "12 godzin",
    timeFormatHelp:
      "Do czasu wyboru każdy widżet korzysta z własnego ustawienia.",
    resolution: "Rozdzielczość",
    width: "Szerokość",
    height: "Wysokość",
    palette: "Paleta",
    background: "Tło",
    advanced: "Zaawansowane ustawienia wyświetlacza",
    padding: "Margines zewnętrzny",
    mediaAsDesigned: "Obraz Media Source tak jak w edytorze",
    mediaAsDesignedHelp: (rotation: number): string =>
      rotation === 0
        ? "Obraz Media Source jest taki sam w obu przypadkach: ten dashboard nie jest obrócony."
        : [
            "Obraz Media Source zachowuje orientację z edytora, co dobrze nadaje się",
            "do podglądu albo karty. Nie jest obrócony dla wyświetlacza, więc aby pokazać go",
            `przez opendisplay.upload_image, ustaw rotation na ${rotation}.`,
            "Gdy wyłączone, obraz jest obrócony dla wyświetlacza.",
            "To, co edytor wysyła na urządzenie, jest zawsze obrócone dla niego.",
          ].join(" "),
    snapSize: "Krok przyciągania",
    pictureWidth: "Szerokość obrazu",
    pictureHeight: "Wysokość obrazu",
    innerPadding: "Margines wewnętrzny",
  },

  customDisplay: { manufacturer: "Własny", name: "Własny wyświetlacz" },

  anchors: {
    lt: "Lewy górny",
    mt: "Górny środek",
    rt: "Prawy górny",
    lm: "Lewy środek",
    mm: "Środek",
    rm: "Prawy środek",
    lb: "Lewy dolny",
    mb: "Dolny środek",
    rb: "Prawy dolny",
  },

  iconPicker: {
    noMatch: "Nie znaleziono ikon",
    search: "Szukaj ikon…",
    none: "Nie znaleziono ikon",
    add: "Dodaj ikonę",
    remove: "Usuń ikonę",
    left: "Przesuń w lewo",
    right: "Przesuń w prawo",
    empty: "Brak ikony",
  },

  pointsField: {
    x: "X",
    y: "Y",
    add: "Dodaj punkt",
    remove: (number: number): string => `Usuń punkt ${number}`,
  },

  fontField: {
    choose: "Wybierz czcionkę",
    loading: "Wczytuję czcionki…",
    missing: (name: string): string => `${name} (nie zainstalowana)`,
  },

  settings: {
    title: "Ustawienia",
    subtitle: "Wyświetlacze, czcionki, widgety i przegląd Twoich dashboardów",
    open: "Otwórz ustawienia",
    back: "Wróć do dashboardów",
    sections: "Sekcje ustawień",
    tabs: {
      overview: "Przegląd",
      displays: "Wyświetlacze",
      fonts: "Czcionki",
      widgets: "Widgety",
    },
    soon: "Wkrótce",
    about: {
      overview: "Rzut oka na to, co już zbudowano.",
      displays:
        "Twoje wyświetlacze i dashboard, który Studio na każdym z nich aktualizuje. Studio wysyła go ponownie, gdy coś się na nim zmieni. Zmiany tutaj są zapisywane od razu.",
      fonts:
        "Czcionki decydują, jak rysowany jest każdy tekst. Zainstaluj czcionkę raz, a potem wybierz ją w polu Czcionka dowolnego elementu lub widgetu.",
      widgets:
        "Widgety czytają Twoje encje, kalendarze i prognozy i rysują je za Ciebie. Paczki z folderu widgetów pojawiają się tutaj.",
    },
    abilities: {
      install: "Instalowanie",
      preview: "Podgląd",
      remove: "Usuwanie",
      reload: "Przeładowanie",
      add: "Dodawanie paczek",
      switch: "Włączanie i wyłączanie",
    },
    overview: {
      dashboards: "Dashboardy",
      elements: "Elementy na dashboardach",
      widgetsInstalled: "Zainstalowane widgety",
      fontsInstalled: "Zainstalowane czcionki",
      mostUsed: "Widgety na Twoich dashboardach",
      noneUsed: "Żaden widget nie jest jeszcze na dashboardzie.",
    },
    fonts: {
      install: "Zainstaluj czcionkę",
      installing: "Instaluję…",
      dropHint: "Upuść tu pliki .ttf lub .otf",
      limit: (size: string): string => `Do ${size} każdy`,
      bundled: "Dołączona do OpenDisplay",
      unused: "Nieużywana",
      usedIn: (count: number): string =>
        `Używana w ${count} ${count === 1 ? "dashboardzie" : "dashboardach"}`,
      noPreview: "Brak podglądu",
      list: "Zainstalowane czcionki",
      remove: (name: string): string => `Usuń ${name}`,
      removeTitle: (name: string): string => `Usunąć ${name}?`,
      removeUnusedBody:
        "Plik czcionki zostanie usunięty. Możesz ją zainstalować ponownie w każdej chwili.",
      removeUsedBody: (count: number, names: string): string =>
        `Używa jej ${count} ${count === 1 ? "dashboard" : "dashboardów"}: ${names}. Ich tekst będzie rysowany czcionką domyślną, dopóki jej nie zainstalujesz ponownie.`,
      removeAction: "Usuń czcionkę",
      eyebrow: "Czcionki",
      installFailed: "Nie udało się zainstalować czcionki",
      removeFailed: "Nie udało się usunąć czcionki",
      loadFailed: "Nie udało się wczytać czcionek",
      notFontFile: (name: string): string =>
        `${name} nie jest plikiem .ttf ani .otf`,
      errors: {
        invalid_font:
          "Ten plik nie jest czcionką, którą renderer potrafi odczytać",
        unsupported_type: "Można zainstalować tylko pliki .ttf i .otf",
        invalid_size: "Plik czcionki nie może być pusty ani większy niż 2 MB",
        invalid_name: "Ta nazwa pliku nie nadaje się na czcionkę",
        font_exists: "Czcionka o tej nazwie jest już zainstalowana",
        reserved_name: "Ta nazwa należy do czcionki dołączonej do OpenDisplay",
        font_in_use: "Dashboardy nadal używają tej czcionki",
        bundled_font: "Czcionki dołączonej do OpenDisplay nie można usunąć",
        not_found: "Tej czcionki nie ma",
      },
    },
    widgets: {
      upload: "Dodaj paczkę",
      noPreview: "Jeszcze bez obrazka",
      reload: "Przeładuj widgety",
      builtin: "Wbudowany",
      custom: "Twój",
      version: (version: string): string => `Wersja ${version}`,
      defaultSize: "Domyślny rozmiar",
      errors: "Paczki, które się nie wczytały",
      list: "Zainstalowane widgety",
    },
  },

  shortcuts: {
    eyebrow: "Pomoc",
    title: "Skróty klawiszowe",
    open: "Skróty klawiszowe",
    groups: {
      edit: "Edycja",
      arrange: "Układanie",
      group: "Grupy",
      view: "Widok",
      history: "Historia",
    },
  },

  dashboardStatus: {
    draft: "Szkic",
    ready: "Gotowy",
  },

  rangesField: {
    from: "Od",
    color: "Kolor",
    add: "Dodaj zakres",
    remove: (number: number): string => `Usuń zakres ${number}`,
    hint: "Każdy zakres trwa do początku następnego. Pierwszy zaczyna się od najniższej wartości.",
  },

  seriesField: {
    entity: "Encja",
    settings: "Ustawienia linii",
    add: "Dodaj serię",
    remove: (number: number): string => `Usuń serię ${number}`,
  },

  importDialog: {
    eyebrow: "Import",
    heading: "Importuj dashboard",
    replaces:
      "Import zastępuje elementy tego dashboardu. Przejmuje też język i format czasu z pliku. Brakujące ustawienia pozostają bez zmian. Nazwa, status i ustawienia wyświetlacza zostają.",
    replacesBasic:
      "Import zastępuje siatkę i wszystkie widżety tego dashboardu. Przejmuje też język i format czasu z pliku. Brakujące ustawienia pozostają bez zmian. Nazwa, status i ustawienia wyświetlacza zostają.",
    gridLost: {
      title: "Siatki nie da się odtworzyć",
      help: "Plik pochodzi ze starszej wersji Studio, która nie zapisywała siatki dashboardu podstawowego. Import utworzy dashboard zaawansowany, w którym każdy widżet jest na swoim miejscu.",
    },
    missingWidgets: {
      title: "Niezainstalowane widżety",
      help: "Zostają w dashboardzie i pokazują symbol zastępczy, dopóki ich nie zainstalujesz.",
    },
    missingFonts: {
      title: "Niezainstalowane czcionki",
      help: "Tekst w tych czcionkach jest rysowany inną czcionką, dopóki nie dodasz ich w ustawieniach.",
    },
    entities: {
      heading: "Wybierz swoje encje",
      nothingToChoose: "Sprawdź encje",
      help: "Plik ma encje osoby, która go utworzyła. Wybierz zamiast nich swoje. Puste pole zostawia encję z pliku i możesz ją zmienić później.",
      slotsHelp:
        "Tego dashboard potrzebuje z Twojego domu. To, co zostawisz puste, pozostanie puste i możesz to uzupełnić później.",
      yours: "Twoja encja",
      missing: "Tej encji nie ma w Twoim Home Assistant.",
      exists: (name: string): string => `Też ją masz: ${name}`,
      usedBy: (names: string): string => `Używają jej: ${names}`,
      upTo: (count: number): string => `Najwięcej możesz wybrać: ${count}.`,
      nothingFits:
        "Nie masz encji, która pasuje do wszystkiego, co jej używa. Nic się tu nie zmieni.",
      templatesTitle: "Szablony",
      templatesHelp:
        "Te szablony też używają encji. Jeśli wybierzesz wyżej inną, zostanie zamieniona także tutaj.",
      inTemplate: (names: string): string => `Encje w szablonie: ${names}`,
      unclear:
        "Sprawdź ten szablon po imporcie. Może używać encji, urządzeń lub obszarów w sposób, którego Studio nie umie zmienić, więc ta część się nie zmieni.",
      unknownFilter:
        "Studio nie zna jednego z filtrów, które mówią, co tu pasuje, więc nie może nic zaproponować. Nic się tu nie zmieni. Sprawdź to po imporcie.",
      unclearWidgets: (names: string): string =>
        "Sprawdź te widżety po imporcie. Używają czegoś innego z domu, " +
        `na przykład urządzenia lub obszaru, i zachowają to, co jest w pliku: ${names}`,
      tooMany:
        "Encji lub szablonów jest za dużo, żeby pytać o każdy z nich. Zawartość pliku zachowa swoje encje. Sprawdź ją po imporcie.",
      notInstalled: (names: string): string =>
        "Te widżety nie są zainstalowane, więc Studio nie wie, jakich encji używają. " +
        `Zachowają to, co jest w pliku: ${names}`,
      next: "Dalej",
      back: "Wstecz",
      skip: "Pomiń",
    },
    webAddresses: {
      title: "Obrazy z internetu",
      help: "Dashboard może wczytywać te adresy za każdym razem, gdy jest rysowany. Ich serwery to widzą, razem z adresem internetowym Twojego domu. Przy każdym jest jego serwer, który może skierować Studio do innego. Pomiń każdy adres, któremu nie ufasz. Dopóki nie potwierdzisz, nic nie jest wczytywane.",
      usedBy: (names: string): string => `Używają go: ${names}`,
      template:
        "To jest szablon. Może wysłać wartości z Twojego Home Assistanta do serwera.",
      shortened: (count: number): string =>
        `Tekst jest dłuższy. Dalszych znaków: ${count}`,
      leaveOut: "Pomiń:",
      serverUnknown: "Serwer nieznany",
      otherServerUnknown: "Może też inny serwer, nieznany",
      leaveAllOut: "Pomiń wszystkie",
      keepAll: "Zostaw wszystkie",
      imagesLeftOut: (names: string): string =>
        `Te obrazy znikną z dashboardu: ${names}`,
      optionsLeftOut: (names: string): string =>
        `Te widżety zostaną, ale bez ustawienia z tym adresem: ${names}`,
    },
    adjusted:
      "Plik powstał dla większego wyświetlacza, więc część elementów zmniejszono lub przysunięto. Po imporcie przesuń je, gdzie chcesz.",
    colorsTitle: "Plik powstał dla innego zestawu kolorów",
    colorsHelp:
      "Wybierz kolor tego dashboardu dla każdego koloru z pliku. Kolory wspólne zostają bez zmian.",
    confirm: "Importuj",
  },

  imagePicker: {
    address: "Adres lub ścieżka",
    media: "Wybierz z multimediów",
    entity: "Encja kamery lub obrazu",
    hint: "Plik z przeglądarki multimediów (multimedia lokalne, Image upload i inne źródła będące plikiem na tym serwerze), encja kamery lub obrazu albo adres internetowy. Strumieni i usług online nie można narysować.",
    unsupported:
      "To nie adres internetowy, encja kamery lub obrazu, źródło multimediów ani plik z /local lub /media.",
    empty: "Brak obrazu",
  },

  colors: {
    clear: "Wyczyść kolor",
    none: "Brak",
    accent: "Akcent",
    gray: (level: number): string => `Szary ${level}`,
    replacementFor: (color: string): string => `Zamiennik dla: ${color}`,
    names: {
      black: "Czarny",
      white: "Biały",
      red: "Czerwony",
      yellow: "Żółty",
      blue: "Niebieski",
      green: "Zielony",
      orange: "Pomarańczowy",
    },
  },

  palettes: {
    bw: "Czarny / biały",
    bwr: "Czarny / biały / czerwony",
    bwy: "Czarny / biały / żółty",
    bwry: "Czarny / biały / czerwony / żółty",
    spectra6:
      "Spectra 6 · czarny / biały / czerwony / żółty / niebieski / zielony",
    seven_color: "Siedem kolorów · Spectra 6 i pomarańczowy",
    grayscale4: "Skala szarości · 4 poziomy",
    grayscale16: "Skala szarości · 16 poziomów",
  },

  /** Splitting a region of a basic dashboard in two. */
  split: {
    selectFirst: "Wybierz region, aby podzielić go na dwa.",
    title: (letter: string): string => `Podziel region ${letter} na dwa`,
    tooNarrow: (letter: string, pixels: number, needed: number): string =>
      `Region ${letter} ma ${pixels} px szerokości. Podział obok siebie wymaga ${needed} px.`,
    tooLow: (letter: string, pixels: number, needed: number): string =>
      `Region ${letter} ma ${pixels} px wysokości. Podział jeden nad drugim wymaga ${needed} px.`,
    gridTooLarge:
      "Siatka jest większa niż wyświetlacz. Aby podzielić region, użyj mniejszej liczby kolumn lub wierszy albo mniejszego odstępu lub marginesu zewnętrznego.",
    tooManySplits:
      "Jest już tyle podzielonych regionów, ile Studio może zapisać.",
  },
  basic: {
    modeTitle: "Edytor",
    basic: "Podstawowy",
    basicHint: "Siatka regionów, w każdym widżet.",
    advanced: "Zaawansowany",
    advancedHint: "Każdy element ustawiasz swobodnie.",
    badgeBasic: "Podstawowy",
    badgeAdvanced: "Zaawansowany",
    stepsLabel: "Kroki edytora",
    stepLayout: "Układ",
    stepWidgets: "Widżety",
    widgetsHeading: "Widżety",
    layoutTitle: "Układ",
    layoutHeading: "Regiony",
    readyMadeHeading: "Gotowe układy",
    readyMade: {
      "one-region": "Jeden region",
      "two-columns": "Dwie kolumny",
      "two-rows": "Dwa wiersze",
      "three-columns": "Trzy kolumny",
      "three-rows": "Trzy wiersze",
      "two-by-two": "Dwa na dwa",
      "large-top": "Duży u góry",
      "large-bottom": "Duży na dole",
      "large-left": "Duży po lewej",
      "large-right": "Duży po prawej",
    },
    leftOutTitle: (count: number): string =>
      `${count} ${plural(count, "widżet się nie mieści", "widżety się nie mieszczą", "widżetów się nie mieści")}`,
    leftOutBody: (count: number): string =>
      count === 1
        ? "Nowy układ ma za mało regionów. Ten widżet zostanie usunięty. Możesz go przywrócić poleceniem Cofnij."
        : "Nowy układ ma za mało regionów. Te widżety zostaną usunięte. Możesz je przywrócić poleceniem Cofnij.",
    changeLayout: "Zmień układ",
    gridHeading: "Siatka",
    columns: "Kolumny",
    rows: "Wiersze",
    gap: "Odstęp",
    regionsHeading: "Regiony",
    regionsHint:
      "Kliknij region, aby go wybrać. Kliknij inny region, aby połączyć go z tym, albo naciśnij Escape, aby wybrać inny. Kliknij dwukrotnie połączony lub podzielony region, aby to cofnąć. Przeciągnij linię między regionami, aby zmienić ich rozmiar.",
    joinStarted: (letter: string): string =>
      `Kliknij inny region, aby połączyć go z ${letter}.`,
    joinInvalid: "To przecięłoby region na pół.",
    cancelJoin: "Anuluj",
    regionCount: (count: number): string =>
      `${count} ${plural(count, "region", "regiony", "regionów")}`,
    cell: (row: number, column: number): string =>
      `Komórka w wierszu ${row} i kolumnie ${column}`,
    regionSize: (columns: number, rows: number): string =>
      `region ${columns}×${rows}`,
    regionPixels: (width: number, height: number): string =>
      `${width}×${height} px`,
    betweenColumns: (first: number, second: number): string =>
      `Linia między kolumnami ${first} i ${second}`,
    betweenRows: (first: number, second: number): string =>
      `Linia między wierszami ${first} i ${second}`,
    betweenRegions: (first: string, second: string): string =>
      `Linia między regionami ${first} i ${second}`,
    leftAndRight: (left: number, right: number): string =>
      `Z lewej ${left} px, z prawej ${right} px`,
    aboveAndBelow: (above: number, below: number): string =>
      `U góry ${above} px, u dołu ${below} px`,
    widgetNeeds: (name: string, pixels: number): string =>
      `${name}: potrzeba co najmniej ${pixels} px`,
    partNeeds: (pixels: number): string =>
      `Każda część potrzebuje co najmniej ${pixels} px`,
    region: (name: string): string => `Region ${name}`,
    emptyRegion: "Pusty region",
    emptyRegionHint: "Wybierz widżet z listy.",
    moveHere: "Przenieś tutaj",
    swapWith: (name: string): string => `Zamień z: ${name}`,
    movedTo: (name: string, region: string): string =>
      `${name} jest teraz w regionie ${region}`,
    swapped: (
      name: string,
      region: string,
      other: string,
      otherRegion: string
    ): string =>
      `${name} jest teraz w regionie ${region}, ${other} w regionie ${otherRegion}`,
    noEmptyRegion: "Każdy region ma już widżet.",
    layoutStepHint:
      "Najpierw narysuj regiony, potem wypełnij je na karcie Widżety.",
    widgetsStepHint:
      "Przeciągnij widżet do regionu albo kliknij go, aby wypełnić zaznaczony region.",
  },
};
