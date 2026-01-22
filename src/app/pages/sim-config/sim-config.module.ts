import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

import { IonicModule } from '@ionic/angular';

import { SimConfigPageRoutingModule } from './sim-config-routing.module';

import { SimConfigPage } from './sim-config.page';

@NgModule({
  imports: [
    CommonModule,
    FormsModule,
    IonicModule,
    SimConfigPageRoutingModule
  ],
  declarations: [SimConfigPage]
})
export class SimConfigPageModule {}
