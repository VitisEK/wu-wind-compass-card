[![](https://img.shields.io/github/release/VitisEK/wu-wind-compass-card/all.svg?style=for-the-badge)](https://github.com/VitisEK/wu-wind-compass-card/releases)
[![hacs_badge](https://img.shields.io/badge/HACS-Default-41BDF5.svg?style=for-the-badge)](https://github.com/hacs/integration)
[![](https://img.shields.io/github/license/VitisEK/wu-wind-compass-card?style=for-the-badge)](LICENSE)
[![](https://img.shields.io/badge/MAINTAINER-%40VitisEK-red?style=for-the-badge)](https://github.com/VitisEK)
[![](https://img.shields.io/badge/GitHub%20Sponsors-SUPPORT-EA4AAA?style=for-the-badge&logo=githubsponsors&logoColor=white)](https://github.com/sponsors/VitisEK)
[![](https://img.shields.io/badge/COMMUNITY-FORUM-success?style=for-the-badge)](https://community.home-assistant.io)

# WU Wind Compass Card (Home Assistant)

A Lovelace custom card that shows **wind direction** as a **compass with a wedge pointer** and a **segmented band**, with support for 15 languages and a built-in **GUI editor**.

![WU Wind Compass Card](images/screenshot.png)

## Features

- Compass-style design with:
  - segmented band (4 arcs, with gaps near cardinal points)
  - wedge/pointer indicating the current wind direction
- Center label uses **16-point compass** (localized)
- Optional wind speed display (unit auto-detected from sensor attribute)
- Optional smoothing (`smooth_deg`) to reduce jitter
- Built-in GUI editor (ha-form) with color picker controls

## Installation

### HACS (recommended)

1. HACS → **Frontend** → **Custom repositories**
2. Add your GitHub repo URL and select **Lovelace**
3. Install **WU Wind Compass Card**
4. Reload resources (or restart Home Assistant)

Then add the resource:

- **Settings → Dashboards → Resources → Add resource**
- URL: `/hacsfiles/wu-wind-compass-card/wu-wind-compass-card.js`
- Type: **JavaScript Module**

### Manual

1. Copy `wu-wind-compass-card.js` to:
   - `/config/www/wu-wind-compass-card.js`
2. Add the resource:

- URL: `/local/wu-wind-compass-card.js`
- Type: **JavaScript Module**

## Usage

### Minimal

```yaml
type: custom:wu-wind-compass-card
entity_direction: sensor.wind_bearing
```

### With speed

```yaml
type: custom:wu-wind-compass-card
name: Wind
entity_direction: sensor.wind_bearing
entity_speed: sensor.wind_speed
```

### Example (tuning)

```yaml
type: custom:wu-wind-compass-card
name: Wind
entity_direction: sensor.wind_bearing
entity_speed: sensor.wind_speed
language: auto   # follow Home Assistant
size: 240
wedge_width_deg: 22.5
smooth_deg: 2
font_center_px: 28
font_labels_px: 14
font_speed_px: 13
wedge_color: var(--accent-color)
segment_color: "rgba(3, 169, 244, 0.18)"
outer_stroke: "var(--ha-card-border-color, rgba(127,127,127,0.35))"
label_color: var(--secondary-text-color)
center_text_color: var(--primary-text-color)
speed_color: var(--secondary-text-color)
```

## Configuration

| Key | Type | Default | Description |
|---|---:|---:|---|
| `entity_direction` | string | **required** | Sensor with wind direction in degrees (0–360). |
| `entity_speed` | string | — | Optional sensor with wind speed. |
| `speed_unit` | string | — | Optional unit override (e.g. `m/s`, `km/h`). If not set, unit is read from the speed entity. |
| `show_speed` | boolean | `true` | Show speed text under the center label. |
| `name` | string | Localized “Wind” | Custom titles are preserved. |
| `language` | string | auto | `auto` or a supported language code. Use `auto` (or omit) for HA/browser detection. |
| `size` | number | `220` | Card SVG size (px). |
| `wedge_width_deg` | number | `22.5` | Pointer wedge width in degrees. |
| `smooth_deg` | number | `0` | If non-zero, keeps last direction if change is smaller than this threshold. |
| `outer_stroke` | string | theme-based | Outer ring stroke color. |
| `segment_color` | string | `rgba(3, 169, 244, 0.18)` | Segmented band color. |
| `label_color` | string | theme-based | Label text color. |
| `center_text_color` | string | theme-based | Center text color. |
| `speed_color` | string | theme-based | Speed text color. |
| `wedge_color` | string | theme-based | Wedge fill color. |
| `font_labels_px` | number | `14` | Label font size. |
| `font_center_px` | number | `28` | Center label font size. |
| `font_speed_px` | number | `13` | Speed font size. |

## Notes

- Direction is normalized to `[0..360)`.
- The center label shows **16-point** cardinal text (localized), while the ring labels are **8-point** (localized).
- Speed is formatted with up to one decimal using the card language. The unit defaults to `unit_of_measurement`.
- If wind direction is unavailable, the card still shows a valid speed reading.
- The configured compass size is its maximum width. The compass scales down in narrower dashboard columns.

## Supported languages

English (`en`), German (`de`), Dutch (`nl`), French (`fr`), Spanish (`es`),
Italian (`it`), Polish (`pl`), Czech (`cs`), Swedish (`sv`), European Portuguese
(`pt`), Brazilian Portuguese (`pt-BR`), Norwegian Bokmål (`nb`), Danish (`da`),
Finnish (`fi`) and Slovak (`sk`).

With `language: auto` or no language setting, the card follows `hass.language`
and updates when it changes. If unavailable, it checks the Home Assistant locale
and then the browser language. Regional variants use the base language when
there is no exact match. Unsupported languages and missing strings use English.
An explicit language code overrides the card language. The editor always
follows Home Assistant.

### Updating translations

Edit `translations/<code>.json`. Compass bearings start at north and advance
clockwise in 22.5° steps. The outer labels use every second bearing.
Run `npm run build` to embed translations in the HACS file.

## Development

Edit `wu-wind-compass-card_src.js` and regenerate the HACS file before committing:

```sh
npm ci --ignore-scripts
npm run build
npm test
```

## License

This project is licensed under the [GNU General Public License, version 3 only](LICENSE) (`GPL-3.0-only`).

## Troubleshooting

- **Card not loading**: verify the resource URL and type (**JavaScript Module**) in **Settings → Dashboards → Resources**.
- **No wedge / center shows “—”**: make sure `entity_direction` provides a numeric state in degrees.
- **Speed missing unit**: either ensure your speed sensor has `unit_of_measurement`, or set `speed_unit:`.

## Changelog

- **1.6.0**
  - Added 15-language support for the card, editor and screen readers.
  - Added English fallback and translation checks during the build.
- **1.5.1**
  - Fixed the JavaScript load error in the 1.5.0 HACS file ([#3](https://github.com/VitisEK/wu-wind-compass-card/issues/3)).
  - Kept the visual editor open and editable during sensor updates ([#1](https://github.com/VitisEK/wu-wind-compass-card/issues/1)).
  - Reduced unnecessary rendering and made the compass fit narrow dashboard columns.
  - Improved Czech and English localization, sensor validation, and handling of unavailable readings.
  - Added reproducible builds, regression checks, and the GPL-3.0-only license.

- **v1.5.0**
  - Added speed text color option (`speed_color`)
  - Color picker UI in editor for color fields
- **v1.4.0**
  - Wedge/segment design with transparent empty areas
  - i18n (en, cs)
  - GUI editor (ha-form) and additional tuning options
