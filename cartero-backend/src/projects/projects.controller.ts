import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import { Transform } from 'class-transformer';
import {
  IsDefined,
  IsIn,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  MaxLength,
  ValidateIf,
} from 'class-validator';
import type { AuthenticatedUser } from 'src/auth/authenticated-user';
import { CurrentUser } from 'src/auth/current-user.decorator';
import { JwtAuthGuard } from 'src/auth/jwt-auth.guard';
import { ProjectsService } from './projects.service';

class ProjectNameDto {
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @Length(1, 80)
  name!: string;
}

class ProjectSearchDto {
  @IsOptional()
  @IsString()
  @MaxLength(120)
  search?: string;

  @IsOptional()
  @IsIn(['recovery'])
  kind?: 'recovery';
}

class ProjectAssignmentDto {
  @ValidateIf((_object, value) => value !== null)
  @IsDefined()
  @IsUUID()
  projectId!: string | null;

  @IsOptional()
  @IsUUID()
  purchaseId?: string | null;
}

@Controller('projects')
@UseGuards(JwtAuthGuard)
export class ProjectsController {
  constructor(private readonly projects: ProjectsService) {}

  @Get()
  list(@CurrentUser() user: AuthenticatedUser) {
    return this.projects.list(user.id);
  }

  @Post()
  create(@CurrentUser() user: AuthenticatedUser, @Body() dto: ProjectNameDto) {
    return this.projects.create(user.id, dto.name);
  }

  @Get('transactions/:id')
  getAssignment(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
  ) {
    return this.projects.getAssignment(user.id, id);
  }

  @Put('transactions/:id')
  assign(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: ProjectAssignmentDto,
  ) {
    return this.projects.assign(user.id, id, dto);
  }

  @Get(':id/candidates')
  candidates(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Query() dto: ProjectSearchDto,
  ) {
    return this.projects.candidates(user.id, id, dto.search?.trim(), dto.kind);
  }

  @Get(':id')
  get(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.projects.get(user.id, id);
  }

  @Patch(':id')
  rename(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: ProjectNameDto,
  ) {
    return this.projects.rename(user.id, id, dto.name);
  }
}
