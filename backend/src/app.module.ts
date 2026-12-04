import { Module } from "@nestjs/common";
import { AuthController } from "./auth/auth.controller.js";
import { PublicController, HealthController } from "./public/public.controller.js";
import { InquiriesController, ProjectsController, ReviewsController, SettingsController, UploadController } from "./admin/admin.controller.js";

@Module({
  controllers: [HealthController, PublicController, AuthController, ProjectsController, ReviewsController, InquiriesController, SettingsController, UploadController],
})
export class AppModule {}
