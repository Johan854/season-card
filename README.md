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
pdf_url: /local/pdf/mode-ete-hiver.pdf
pdf_label: Guide
```

## Guide PDF
Avec `pdf_url`, un bouton **Guide** apparaît à droite des pastilles. Range le fichier dans `/config/www/pdf/` : il est alors accessible par `/local/pdf/nom-du-fichier.pdf`.
Sur ordinateur et tablette Android, le PDF s'ouvre dans une fenêtre par-dessus le tableau de bord (croix ou touche Échap pour fermer, bouton « Onglet » pour l'ouvrir à part). Sur iPhone et iPad, il s'ouvre dans un nouvel onglet, car Safari affiche mal les PDF intégrés. `pdf_mode` force l'un ou l'autre.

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
| `pdf_url` | | Adresse d'un PDF (ex. `/local/pdf/mode-ete-hiver.pdf`) : ajoute un bouton |
| `pdf_label` | `Guide` | Texte du bouton PDF |
| `pdf_mode` | `auto` | `auto` (onglet sur iPhone/iPad, fenêtre ailleurs), `popup`, `tab` |

Le bloc « Nuance de couleur » est identique à celui des autres cartes. La carte ne fait que basculer l'interrupteur : tes automatisations restent gérées par Home Assistant.


## Bouton « À domicile / Absent » (v1.2.0)

Option `presence_entity` : un `input_boolean` (activé = absent), par exemple
`input_boolean.chauffage_absence` du package `chauffage_gainable_poele.yaml` (v1.12).
Un bouton s'affiche sous la scène : **À domicile** / **Absent**, avec une
confirmation avant chaque bascule.

```yaml
presence_entity: input_boolean.chauffage_absence
home_label: À domicile
away_label: Absent
away_confirm: Le poêle s'arrête, le gainable passe en réduit et R2D2 lance le ménage.
home_confirm: Le poêle redémarre et le gainable revient à la consigne de jour.
```

![Bouton absence](apercu-absence.png)

## Bouton « Sommeil de jour » (v1.3.0)
```yaml
sleep_entity: input_boolean.chauffage_sommeil_jour   # interrupteur, sans confirmation
sleep_label: Sommeil de jour
sleep_on_text: "Lun-ven 9h–15h30 : poêle bloqué, gainable en réduit s'il force"
sleep_off_text: "Désactivé : le poêle peut repartir à toute heure"
```
