CREATE TABLE "catalog_sample" (
  "disciplineKey" TEXT PRIMARY KEY,
  "categoryKey" TEXT NOT NULL,
  "position" INTEGER NOT NULL
);
CREATE UNIQUE INDEX "catalog_sample_position_key" ON "catalog_sample" ("position");

INSERT INTO "catalog_sample" ("disciplineKey", "categoryKey", "position") VALUES
('obedience', 'everyday', 0),
('recall', 'everyday', 1),
('puppy', 'everyday', 2),
('calm', 'everyday', 3),
('tricks', 'everyday', 4),
('competitive-obedience', 'obedience-sports', 5),
('rally-obedience', 'obedience-sports', 6),
('dogdancing', 'obedience-sports', 7),
('nosework', 'scent', 8),
('tracking', 'scent', 9),
('mantrailing', 'scent', 10),
('agility', 'agility-sports', 11),
('hoopers', 'agility-sports', 12),
('disc-dog', 'agility-sports', 13),
('canicross', 'mushing', 14),
('bikejoring', 'mushing', 15),
('dogtrekking', 'mushing', 16);
