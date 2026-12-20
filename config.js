/*
 * CONFIGURACIÓN DE LA APP DE MENÚS – solo hay que tocar este archivo.
 *
 * API_URL: dirección del puente de Apps Script (termina en /exec).
 *          Vacía = MODO DEMOSTRACIÓN: datos de ejemplo guardados solo en este dispositivo.
 * PREFIJO: prefijo de almacenamiento y caché ('menuspru-' en pruebas; 'mm-menus-' en la real).
 * TELEFONO_AVISO: teléfono de gestión para avisar si un dato del evento está mal
 *          (aparece el botón «Llamar a gestión»). Vacío = solo se muestra el texto.
 */
window.CONFIG = {
  API_URL: 'https://script.google.com/macros/s/AKfycbw84V-HSyHmHKvcSPhcVRsdQ5iIQu4FUQceITHdGYyLAOj3VCtkkeIp9-QOccMMiYZh/exec',
  PREFIJO: 'mm-menus-',
  NOMBRE_CASA: 'Casa María Madre',
  NOMBRE_APP: 'Menús',
  VERSION: '0.12.1',
  TRAZAS: true, // 0.5.11: trazas activadas
  QR_OPINIONES: false, // 0.11.0: QR del comedor: apagado hasta tener el puente A2.9 en la real
  TELEFONO_AVISO: ''
};
