import { ApiProperty } from "@nestjs/swagger";

export class VideoUploadDto {
  @ApiProperty()
  id!: string;

  @ApiProperty({ enum: ["pending"] })
  status!: "pending";

  @ApiProperty({ type: Date })
  createdAt!: Date;
}

export class SessionVideoDto {
  @ApiProperty()
  id!: string;

  @ApiProperty({ type: Date })
  createdAt!: Date;

  @ApiProperty({ type: Date })
  updatedAt!: Date;

  @ApiProperty({ type: String, nullable: true })
  error!: string | null;

  @ApiProperty({
    enum: [
      "completed",
      "uploading",
      "pending",
      "processing",
      "failed",
      "deleting",
    ],
  })
  status!:
    | "completed"
    | "uploading"
    | "pending"
    | "processing"
    | "failed"
    | "deleting";

  @ApiProperty({ type: Number, nullable: true })
  duration!: number | null;
}

export class VideoPlaybackDto {
  @ApiProperty()
  url!: string;

  @ApiProperty()
  expiresIn!: number;
}
