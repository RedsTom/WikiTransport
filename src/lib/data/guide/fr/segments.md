---
id: segments
title: Segments & Coins
order: 6
updated: 2026-11-29
---

## Que sont les segments partagés ?

Quand **deux lignes ou plus partagent le même segment** entre deux stations, elles forment un segment partagé. Au lieu de les dessiner l'une sur l'autre, WikiTransport les décale pour que chaque ligne soit visible côte à côte.

Les segments partagés sont détectés automatiquement — pas besoin de les créer manuellement.

## Ajuster l'ordre des lignes sur un segment partagé

Quand des lignes partagent un segment, vous pouvez contrôler quelle ligne apparaît au-dessus :

1. Ouvrez <guide-btn icon="linear_scale">Segments</guide-btn> dans la barre de gauche
2. Cliquez sur un segment partagé dans la liste
3. Dans le panneau droit, glissez les lignes pour les réordonner

La ligne en haut de la liste est dessinée à l'extérieur (la plus éloignée du centre), et celle en bas à l'intérieur.

## Espacement des lignes sur un segment partagé

Vous pouvez personnaliser l'écart entre les lignes sur chaque segment partagé :

1. Sélectionnez un segment partagé (avec le panneau **Segments** ouvert)
2. Dans le panneau droit, ajustez le champ **Écartement des lignes** (glissez horizontalement ou saisissez une valeur) pour augmenter ou réduire la distance entre les lignes parallèles
3. Cliquez sur <guide-btn icon="undo">Réinitialiser</guide-btn> à côté du champ pour revenir à l'espacement par défaut

Lorsqu'une station se trouve sur un segment partagé ou près d'un coin arrondi où les lignes s'écartent, le point de la station s'élargit automatiquement en forme de pilule pour recouvrir toutes les lignes desservies.

## Segments simples

Un segment utilisé par une seule ligne apparaît sous **Segments simples** dans le panneau Segments. Cliquez dessus pour voir ses extrémités et accéder à cet endroit sur le canevas.

## Arrondi des coins

Quand une ligne change de direction à une station, elle crée un coin. Vous pouvez ajuster l'arrondi de ces coins :

1. Survolez un point de jonction — un indicateur circulaire apparaît
2. Cliquez pour le sélectionner
3. Dans le panneau droit (section Coins), utilisez le curseur pour ajuster le **rayon d'arrondi**

Valeurs petites = coins plus nets. Valeurs grandes = courbes plus rondes.

Réinitialisez un coin à son rayon par défaut avec <guide-btn icon="restore">Réinitialiser</guide-btn>.

## Sélection des segments

Les segments ne peuvent être sélectionnés que lorsque le panneau **Segments** est ouvert dans la barre de gauche :

- Quand le panneau est fermé, cliquer sur un segment se comporte comme un clic normal — il sélectionne la ligne ou la station en dessous.
- Quand le panneau est ouvert, cliquer sur un segment partagé le sélectionne et ouvre ses propriétés dans le panneau droit.

Quand un segment est sélectionné, il se met en évidence sur le canevas pour que vous puissiez voir exactement quel parcours il recouvre.
