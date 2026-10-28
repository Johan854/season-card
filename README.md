# Season Card (FR)

Carte Home Assistant « mode été / hiver » : un interrupteur (`input_boolean`) en grand, une scène animée (flocons en hiver, soleil en été), un texte d'explication, la température extérieure en petit et des pastilles d'état. Style verre, thème clair/sombre automatique, éditeur visuel, textes en français.

## Installation (HACS)
HACS → ⋮ → Dépôts personnalisés → `https://github.com/Johan854/season-card`, catégorie **Tableau de bord**. Puis recharger le navigateur.

## Exemple
```yaml
type: custom:season-card
entity: input_boolean.ete_hiver      # on = hiver, off = été
outdoor_entity: sensor.temperature_exterieur
name: Saison
winter_text: Chauffage autorisé, freecooling interdit.
summer_text: Freecooling autorisé, démarrage automatique du poêle désactivé.
chips:
  - entity: input_boolean.freecooling
    name: Freecooling
  - entity: climate.poele
    name: Poêle
```

## Options
| Option | Défaut | Description |
|---|---|---|
| `entity` | obligatoire | `input_boolean` de la saison |
| `invert` | `false` | `true` : activé = été |
| `outdoor_entity` | | Température extérieure, en petit à côté du libellé |
| `name` | `Saison` | Titre |
| `winter_label`, `summer_label` | `Hiver`, `Été` | Libellés |
| `winter_text`, `summer_text` | voir l'exemple | Textes d'explication |
| `chips` | `[]` | Pastilles d'état (`entity`, `name`, `icon`) ; un clic ouvre l'entité |
| `show_since` | `true` | « Depuis le… » |
| `snow` | `true` | Flocons animés en hiver |
| `theme` | `auto` | `auto`, `light`, `dark` |

Le bloc « Nuance de couleur » est identique à celui des autres cartes. La carte ne fait que basculer l'interrupteur : tes automatisations restent gérées par Home Assistant.
