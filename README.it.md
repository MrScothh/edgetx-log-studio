# EdgeTX Log Studio

[![CI](https://github.com/MrScothh/edgetx-log-studio/actions/workflows/ci.yml/badge.svg)](https://github.com/MrScothh/edgetx-log-studio/actions/workflows/ci.yml)
[![Web app](https://github.com/MrScothh/edgetx-log-studio/actions/workflows/pages.yml/badge.svg)](https://mrscothh.github.io/edgetx-log-studio/)
[![Licenza: BSD-3-Clause](https://img.shields.io/badge/license-BSD--3--Clause-blue.svg)](LICENSE)

Visualizzatore offline dei log di telemetria che le radio EdgeTX e OpenTX scrivono sulla scheda SD. Funziona con
qualsiasi controllore di volo che manda la telemetria alla radio (INAV, Betaflight, ArduPilot attraverso un ricevitore
CRSF o un altro): il log è quello della radio, non quello del controllore di volo.

Tutto viene letto sul tuo computer: niente viene caricato in rete.

*Read in English: [README.md](README.md)*

## Come averlo

| | |
|---|---|
| **App per Windows** | Installer dall'[ultima release](https://github.com/MrScothh/edgetx-log-studio/releases/latest) (`EdgeTX-Log-Studio_<versione>_x64-setup.exe`). Installazione per utente (senza diritti di amministratore), si aggiorna da sola (aggiornamenti firmati dalle release di questo repository). |
| **Web app** | **<https://mrscothh.github.io/edgetx-log-studio/>**: si installa come app dal browser; dopo la prima visita funziona del tutto offline. I file che apri vengono letti localmente nel browser. |
| **File singolo** | `EdgeTX-Log-Studio-<versione>.html` dalle release: un solo file autonomo, da aprire in Chrome o Edge dal disco o da una chiavetta USB, senza rete. |

Come attivare la registrazione dei log sulla radio e come funziona ogni pagina: vedi la
[documentazione](https://github.com/MrScothh/edgetx-log-studio/wiki) (anche in [`docs/`](docs/Home.md), in inglese).

## Cosa mostra

- **Overview**: durata, tempo armato, quota, velocità, batteria e cella più basse, corrente e capacità usata, qualità del
  link, satelliti, distanza; grafici di quota, batteria, link e gas.
- **Radio link**: RSSI delle due antenne, qualità del link e SNR in salita e in discesa, potenza di trasmissione,
  frequenza dei pacchetti, antenna.
- **Power**: tensione del pacco e della cella, corrente, capacità usata, carica residua, batteria della radio.
- **Attitude**: rollio, beccheggio e imbardata in gradi, velocità verticale.
- **GPS & altitude**: la traccia su una mappa (offline, o su immagini satellitari se lo scegli), velocità al suolo,
  quota barometrica e GPS, satelliti, prua.
- **Sticks & switches**: stick, potenziometri e slider, tutti gli interruttori e il modo di volo su un'unica linea del
  tempo, gli interruttori logici che sono cambiati.
- **Channels**: ogni canale di uscita che si è mosso, con i nomi del modello della radio e dei modi del controllore di
  volo.
- **Explorer**: qualsiasi colonna del log, su un solo grafico.

Tutti i grafici condividono l'asse dei tempi e il cursore: trascina per ingrandire, doppio clic per tornare indietro,
Ctrl+rotella per ingrandire attorno al cursore. Il cursore si ferma su ogni riga registrata. In tutte le pagine tranne
Sticks & switches una striscia con i modi di volo resta fissata sotto l'intestazione del log, allineata ai grafici. Più
log si aprono in schede, che si riordinano trascinandole o con Ctrl+Maiusc+Sinistra/Destra.

Il modo di volo che manda il controllore dice anche quando l'aereo era armato (INAV manda OK, WAIT o !ERR da
disarmato; Betaflight aggiunge `*`, `!` o `?` al modo): il tempo armato e le fasce "armato" sui grafici vengono da lì.
Una pausa nel log (registrazione spenta) inizia una nuova parte, e un log in più parti si può guardare una parte alla
volta. Le righe che la radio ha scritto senza telemetria (link perso, ricevitore spento) contano come mancanti, non come
zero.

## Profili degli aerei

Scegli la radice della scheda SD della radio (con la radio collegata in USB come archivio) e ogni modello diventa un
profilo: il nome, l'immagine da `IMAGES/`, i nomi dei canali e le fasi di volo. I suoi log compaiono nella pagina "Logs
on the SD card". Un log si apre con il profilo il cui nome del modello sta all'inizio del nome del file; un profilo
scelto a mano nell'intestazione del log viene ricordato per quel file, anche per le copie rinominate.

Aggiungi al profilo il `diff all` del controllore di volo (INAV o Betaflight, salvato come testo) per vedere quale modo
comanda ogni canale. Il suo intervallo di ARM completa lo stato armato dove il log non ha il modo di volo (link perso, o
un firmware che nel testo del modo non lo dice). Il numero di celle della batteria dà la tensione per cella quando il
log non ce l'ha.

## Sviluppo

```
npm ci
npm run dev           # nel browser, http://localhost:5174
npm test
npm run typecheck
npm run build:web     # web app offline (PWA) in dist-web/
npm run build:single  # file HTML singolo in dist-single/
npm run build:exe     # installer per Windows (Tauri, NSIS) in src-tauri/target/release/bundle/nsis
```

La build per desktop richiede Rust (stable). I test di unità usano solo log sintetici: non fare mai commit di log veri,
file dei modelli o file `diff all`. Altro in [Development](docs/Development.md) e [CONTRIBUTING.md](CONTRIBUTING.md).

### Release (manutentore)

Gli aggiornamenti per desktop sono firmati con una chiave minisign che **non** è nel repository
(`%USERPROFILE%\.tauri\edgetx-log-studio.key` sulla macchina del manutentore). Aggiorna la versione in `package.json`
e `src-tauri/Cargo.toml`, aggiungi le novità a [CHANGELOG.md](CHANGELOG.md), poi:

```
git commit -am "Release x.y.z" && git push
node scripts/release.mjs --repo MrScothh/edgetx-log-studio --notes "Novità"
```

Lo script compila l'installer, il file singolo e lo zip della web app, crea la release su GitHub e carica `latest.json`
(il manifest dell'aggiornamento). Nelle build di release i percorsi locali della macchina (cartella utente, registro di
Cargo, repository) diventano nomi neutri, e lo script non pubblica un eseguibile che contenga ancora la cartella utente
o il nome utente. La web app viene ripubblicata su GitHub Pages a ogni push su `main`, e `docs/` sulla wiki.

## Aiuto, contributi, sicurezza

- Domande e idee: [Discussions](https://github.com/MrScothh/edgetx-log-studio/discussions); problemi: [issue](https://github.com/MrScothh/edgetx-log-studio/issues/new/choose). Vedi [SUPPORT.md](SUPPORT.md).
- Contributi: [CONTRIBUTING.md](CONTRIBUTING.md) e il [codice di condotta](CODE_OF_CONDUCT.md).
- Problemi di sicurezza: segnalali in privato, vedi [SECURITY.md](SECURITY.md).
- Novità tra le versioni: [CHANGELOG.md](CHANGELOG.md).

## Licenza

BSD-3-Clause, vedi [LICENSE](LICENSE). Componenti di terze parti: [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
