# cv-interactivo

El currículum de Daniel Galván Cancio, pensado para quien contrata y quizá no ha visto nunca una
terminal. Se lee como una entrevista. El visitante elige una pregunta, o escribe la suya, y la
página responde con un texto corto y una animación.

HTML, CSS y JavaScript a mano, sin framework, sin compilación y sin dependencias. Parte del diseño
de [dangalcan-landing](https://github.com/Dangalcan/dangalcan-landing).

## Verlo

Los scripts son módulos y los navegadores no los cargan desde el disco, así que hace falta un
servidor.

```bash
node tests/serve.js
```

Se abre en <http://127.0.0.1:8779>. Para tenerlo en un solo archivo, que sí funciona con doble clic
y sin conexión:

```bash
python scripts/build_html.py
```

## Cambiarlo

- **Una pregunta** es un `<details class="ask">` de `index.html`. `data-demo` es su animación,
  `data-note` la línea que va debajo y `data-keys` los comienzos de las palabras que llevan a ella
  cuando alguien escribe, sin tildes. No hay ningún modelo detrás.
- **Una animación** es una función de `assets/js/demos.js`, con su nombre en `demos`, al final.
- **Colores, letra y espacios** están en `assets/css/tokens.css`.
- **La dirección** de la página está en el `<head>` de `index.html`.

Sin JavaScript se lee entero y las preguntas se abren. Con `prefers-reduced-motion` nada se mueve.

## Probarlo

```bash
cd tests
npm ci
npx playwright install
npx playwright test
```

## Licencias

La letra es JetBrains Mono, con licencia SIL OFL 1.1, incluida en `assets/fonts/`.
