import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from './api';
import { Rol } from './models';

/**
 * Protege una ruta que requiere cualquier sesión autenticada.
 */
export const authGuard: CanActivateFn = async () => {
    const auth = inject(AuthService);
    const router = inject(Router);

    if (await auth.comprobar()) {
        return true;
    }

    return router.createUrlTree(['/ingresar']);
};

/**
 * Protege una ruta y limita el acceso a los roles indicados.
 * La comprobación del token se realiza contra el backend antes de leer el rol.
 */
export const roleGuard = (rolesPermitidos: readonly Rol[]): CanActivateFn => {
    return async () => {
        const auth = inject(AuthService);
        const router = inject(Router);

        const sesionValida = await auth.comprobar();

        if (!sesionValida) {
            return router.createUrlTree(['/ingresar']);
        }

        const usuario = auth.usuario();

        if (!usuario || !rolesPermitidos.includes(usuario.rol)) {
            return router.createUrlTree(['/']);
        }

        return true;
    };
};
