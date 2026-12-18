# Tienda con PayPal y acceso con Google / GitHub

Todo funciona en local: frontend en `http://localhost:5173` y backend en `http://localhost:8080`.

## 1. Credenciales

Las credenciales van en un archivo `.env` en la raíz del proyecto (junto a `pom.xml`). El backend lo lee al arrancar y Git lo ignora. Usa `.env.example` como plantilla. Después de cambiarlo, reinicia el backend.

| Variable | Dónde se obtiene |
|---|---|
| `PAYPAL_CLIENT_ID`, `PAYPAL_CLIENT_SECRET` | developer.paypal.com → Apps & Credentials → **Sandbox** → tu app |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | console.cloud.google.com → APIs y servicios → Credenciales → Crear ID de cliente OAuth → Aplicación web |
| `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET` | github.com/settings/developers → OAuth Apps → New OAuth App |

URLs que hay que registrar en cada proveedor:

| Proveedor | Campo | Valor |
|---|---|---|
| Google | URI de redireccionamiento autorizado | `http://localhost:8080/login/oauth2/code/google` |
| GitHub | Homepage URL | `http://localhost:5173` |
| GitHub | Authorization callback URL | `http://localhost:8080/login/oauth2/code/github` |

Mientras un proveedor no tenga credenciales, su botón aparece desactivado y la app funciona igual.

## 2. Probar una compra

1. Entra a **Tienda** en el menú.
2. Elige un paquete y pulsa el botón de PayPal.
3. En la ventana de PayPal inicia sesión con tu cuenta **personal** de sandbox (developer.paypal.com → Sandbox → Accounts, la que termina en `@personal.example.com`). No uses la business: esa es la que cobra.
4. Al aprobar, las TaskCoins se suman al momento. El dinero es de prueba.
5. Compra ropa con TaskCoins y pulsa **Ponérmelo**. El personaje del mundo la lleva puesta.

| Paquete | Precio | TaskCoins |
|---|---|---|
| `PACK_80` | 1 USD | 80 |
| `PACK_400` | 5 USD | 400 |
| `PACK_800` | 10 USD | 800 |
| `PACK_1600` | 20 USD | 1600 |

| Artículo | Parte | Precio |
|---|---|---|
| Camiseta estelar | Camiseta | 80 |
| Chaqueta de explorador | Camiseta | 150 |
| Vaqueros | Pantalón | 100 |
| Gorra de aventurero | Gorra | 120 |
| Disfraz de dinosaurio | Disfraz | 400 |

## 3. Cómo funciona

**Pago.** El navegador solo conoce el Client ID. El precio lo pone el servidor (`CoinPack`), no el navegador. Al cobrar, el servidor comprueba con PayPal que el importe cobrado coincide con el paquete y suma las monedas con una actualización condicional: aunque la captura se repita, se acreditan una sola vez.

| Ruta | Qué hace |
|---|---|
| `GET /api/v1/shop` | Saldo, paquetes, artículos y Client ID |
| `POST /api/v1/shop/payments` | Crea la orden en PayPal (`{"packId":"PACK_400"}`) |
| `POST /api/v1/shop/payments/{orderId}/capture` | Cobra la orden y suma las TaskCoins |
| `POST /api/v1/shop/items/{itemId}/purchase` | Compra un artículo con TaskCoins |
| `PUT` / `DELETE /api/v1/shop/items/{itemId}/equip` | Ponerse o quitarse un artículo |

**Acceso con Google o GitHub.** El botón lleva a `http://localhost:8080/oauth2/authorization/{google|github}`. Al volver, el backend busca o crea la cuenta (con su mascota) y redirige al frontend con un código de un solo uso, válido dos minutos. El frontend lo canjea por el JWT en `POST /api/v1/auth/oauth/exchange`. Una cuenta externa solo se une a una cuenta existente si el proveedor confirma que el correo está verificado.

Código: `entity/CoinPack`, `entity/ShopItem`, `payment/PayPalClient`, `service/impl/ShopServiceImpl`, `security/oauth/` y `frontend/src/shop/`. Pruebas: `ShopIntegrationTest` (con un PayPal falso) y `OAuthIntegrationTest`.
