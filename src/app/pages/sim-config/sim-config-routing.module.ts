import { NgModule } from '@angular/core';
import { Routes, RouterModule } from '@angular/router';

import { SimConfigPage } from './sim-config.page';

const routes: Routes = [
  {
    path: '',
    component: SimConfigPage
  }
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})
export class SimConfigPageRoutingModule {}
