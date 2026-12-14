import { Routes } from '@angular/router';
import { InicioComponent } from './pages/inicio.component';
import { AuthComponent } from './pages/auth.component';
import { ClienteComponent } from './pages/cliente.component';
import { TrabajadorComponent } from './pages/trabajador.component';
import { AdministradorComponent } from './pages/administrador.component';
import { roleGuard } from './core/auth.guard';

export const routes: Routes = [
    { path: '', component: InicioComponent },
    { path: 'registro', component: AuthComponent, data: { modo: 'registro' } },
    { path: 'ingresar', component: AuthComponent, data: { modo: 'ingresar' } },
    {
        path: 'cliente',
        component: ClienteComponent,
        canActivate: [roleGuard(['CLIENTE', 'EMPRESA'])]
    },
    {
        path: 'trabajador',
        component: TrabajadorComponent,
        canActivate: [roleGuard(['TRABAJADOR'])]
    },
    {
        path: 'administrador',
        component: AdministradorComponent,
        canActivate: [roleGuard(['ADMIN'])]
    },
    { path: '**', redirectTo: '' }
];
