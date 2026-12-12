export type DogInput = {
  name: string;
  breed?: string;
  birthDate?: string | null;
};

export type DogDetails = {
  id: string;
  name: string;
  breed: string | null;
  birthDate: Date | null;
  avatarVersion: string | null;
  userId: string;
  archivedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
};

export type LockedDog = Pick<DogDetails, "id" | "name" | "avatarVersion"> & {
  locked: true;
  archivedAt?: Date | null;
};

export type DogListItem = DogDetails | LockedDog;

export type DogDisciplineProgress = {
  id: string;
  name: string;
  description: string | null;
  averageRating: number | null;
  averageSuccessRate: number | null;
  lastTrainingAt: Date | null;
  exerciseTraining: { exerciseId: string; lastTrainingAt: Date }[];
  goalCount: number;
  completedGoalCount: number;
  exerciseCount: number;
};

export type DogProfile = DogDetails & { disciplines: DogDisciplineProgress[] };
