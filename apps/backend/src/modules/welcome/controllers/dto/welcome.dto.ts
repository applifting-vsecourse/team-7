import { ApiProperty } from "@nestjs/swagger";

export class WelcomeDto {
  @ApiProperty()
  message!: string;
  @ApiProperty()
  name!: string;
  @ApiProperty()
  description!: string;
  @ApiProperty()
  version!: string;
  @ApiProperty()
  healthCheck!: string;
  @ApiProperty()
  restApi!: string;
  @ApiProperty()
  swaggerDocs!: string;
  @ApiProperty()
  authEndpointsDocs!: string;
}
