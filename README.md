# TubeVault

Extension Firefox pour sauvegarder, organiser et retrouver facilement vos vidéos YouTube.

## Installation

Téléchargez le fichier `.xpi` de la [dernière release](../../releases/latest) et ouvrez-le dans Firefox (ou glissez-le dans une fenêtre Firefox). L'extension est signée par Mozilla et reste installée de façon permanente.

## Publier une nouvelle version

1. Incrémenter `version` dans `manifest.json` (Mozilla refuse de signer deux fois la même version).
2. Commit, puis créer et pousser un tag :
   ```bash
   git tag v1.0.1 && git push origin main --tags
   ```
3. La GitHub Action signe l'extension via addons.mozilla.org (canal *unlisted*) et publie le `.xpi` dans une release.

### Configuration initiale (une seule fois)

Créer des identifiants API sur <https://addons.mozilla.org/developers/addon/api/key/> puis les ajouter comme secrets du dépôt :

```bash
gh secret set AMO_JWT_ISSUER   # "JWT issuer" (user:xxxx:xxx)
gh secret set AMO_JWT_SECRET   # "JWT secret"
```

## Développement

`about:debugging#/runtime/this-firefox` → « Charger un module complémentaire temporaire » → sélectionner `manifest.json`.
