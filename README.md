# Encore · Best Utility

Node.js 24. No runtime dependencies. Run npm start from this folder, then visit http://localhost:3000 in the same browser. On Windows use Iniciar.cmd. Run npm test for local tests with simulated Hevy responses.

## Configuración privada

1. En https://developers.hevy.com/apps crea Encore con permiso exclusivo read-workout. Registra http://localhost:3000/oauth/callback para desarrollo. Añade el equivalente HTTPS exacto para producción.
2. Copia .env.example como .env y rellena HEVY_CLIENT_ID y HEVY_CLIENT_SECRET en privado. Nunca incluyas .env en entregas. Reinicia el servidor. Prueba primero en localhost, sin sustituir el nombre por la IP.
3. Conectar Hevy abre el consentimiento. El servidor usa https://hevy.com/oauth/authorize y https://hevy.com/api/token según https://developers.hevy.com/authentication. Consulta GET https://api.hevyapp.com/v1/workouts con Bearer y diez registros por página. Carga hasta 50 por tanda y 300 en total. El cálculo incluye todas las series registradas. Una secuencia exige idéntico orden, tipos de serie y agrupación de superseries. El tiempo incluye descansos y pausas del cronómetro. Ocultar una fecha cambia la muestra hasta recargar.
4. Para desplegar usa un proceso persistente Node 24 o el Dockerfile, una sola réplica y HTTPS. Configura ORIGIN con la URL pública sin barra final, PORT según el alojamiento y OPERATOR y CONTACT con el responsable y su contacto públicos. Usa el gestor de secretos del proveedor para las credenciales. Configura límites de tráfico y evita registrar consultas de /oauth/callback, cookies, cabeceras de autorización y contenido. Verifica los términos del proveedor y actualiza el aviso de privacidad según región, proveedores y registros efectivos antes de aceptar usuarios. La ruta /status devuelve ready y connected sin revelar secretos.
5. Cada reinicio borra las sesiones. No se guarda refresh_token. Cerrar sesión elimina la sesión de Encore. Para revocar el permiso utiliza Apps and AI plugins en Hevy. Evita compartir equipo con pestañas de historial abiertas. Solo se recuerda el idioma en localStorage.
6. Antes de enviar prueba dos cuentas, una privada, el enlace de sesión y la alternativa manual por fecha, la cancelación, la paginación, la caducidad y la revocación. Verifica los enlaces en iOS y Android. Solicita revisión a Hevy antes de exceder las diez cuentas de prueba. Comprueba los requisitos vigentes en https://developers.hevy.com/terms y https://www.hevyapp.com/labs/rules/.

## Judge walkthrough

Choose English. Start with 35 minutes and a five-minute buffer. Select Lat pulldown. Four of five demo sessions fit. Increase the buffer to ten minutes. One fits. Inspect all five dates, including the overruns. Connect your own Hevy account and choose an exercise from your log. Increase the time if necessary. Use the date and exercise order to find the original in Hevy and select Copy workout. Encore never writes to the account.


## Optional Render deployment

Use render.yaml as a Blueprint for a single free Docker web service in Frankfurt. Check plan availability before creation. Set the two Hevy credentials when prompted. OPERATOR and CONTACT will appear publicly. The service uses RENDER_EXTERNAL_URL unless ORIGIN is set. Add the exact HTTPS callback path /oauth/callback in Hevy Developers before testing. Do not copy the local .env into the image or upload it to GitHub. Restarting or sleeping the service invalidates sessions. Verify /status and a fresh OAuth login after deployment.
