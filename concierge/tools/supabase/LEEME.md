# Área cliente segura con Supabase

Así queda el acceso:
1. El cliente escribe su email y pulsa "Enviarme el código".
2. Supabase le envía un código de 6 cifras, pero **solo si tú has verificado ese email**. Cualquier otro email ni siquiera recibe código.
3. Con el código entra y ve **solo sus itinerarios**. La base de datos lo impide en el servidor, no en el navegador.
4. Tú entras igual, con tu email de admin, y ves el panel con todos los clientes.

## Pasos (unos 15 minutos)

1. **Crear el proyecto.** Entra en supabase.com, crea una cuenta gratuita y luego "New project". Elige la región Europa (Frankfurt o París).
2. **Crear las tablas.** En el menú: SQL Editor → New query. Pega todo el archivo `schema.sql`, cambia el email de admin de la última línea si quieres usar otro, y pulsa Run.
3. **Email con código en lugar de enlace.** Authentication → Emails → Templates → "Magic Link". Cambia el cuerpo por:
   ```
   <h2>Tu código de acceso a Mey Society</h2>
   <p>Tu código es: <strong>{{ .Token }}</strong></p>
   <p>Caduca en 1 hora. Si no lo has pedido tú, ignora este email.</p>
   ```
4. **Servidor de correo propio (obligatorio).** El correo de prueba de Supabase solo envía a los miembros de tu equipo y con un límite muy bajo. Ve a Authentication → Emails → SMTP Settings y conecta un proveedor gratuito como Resend o Brevo, con el remitente de tu dominio.
5. **Dirección de la web.** Authentication → URL Configuration → Site URL: tu dominio, por ejemplo `https://www.meysociety.com`.
6. **Pasar las dos claves.** Copia la **Project URL** y la clave **anon public** desde Project Settings → API. Esa clave es pública por diseño: la protección está en las reglas de la base de datos.
   No copies nunca la clave `service_role`: esa sí es secreta.

Con eso, en `app.js` se rellena:
```js
supabase: { url: "https://xxxx.supabase.co", anonKey: "eyJ..." },
```
Mientras esté vacío, la web funciona en modo demostración: los datos se guardan solo en ese navegador.

## Día a día
- **Dar acceso a un cliente:** en el panel de admin, crea su itinerario con su email y deja marcada la casilla "Email verificado por mí".
- **Quitar el acceso:** pulsa "✓ Email verificado" en su fila. Pasa a "Sin verificar" y desde ese momento no ve nada, aunque tuviera sesión abierta.
