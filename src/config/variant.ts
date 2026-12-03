// ¿Qué app es esta? La de la tienda o «Analistas Beta», la app de pruebas de la
// versión 2 (se instala aparte, con su propio identificador; ver
// docs/V2_CONSTRUCCION.md).
//
// Se lee del identificador con el que se compiló la app, no de una variable al
// publicar: así una actualización no puede equivocarse de app.
import * as Application from 'expo-application';

export const IS_BETA: boolean = (Application.applicationId ?? '').endsWith('.beta');
