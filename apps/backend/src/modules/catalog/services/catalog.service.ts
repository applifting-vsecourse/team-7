import { Injectable } from "@nestjs/common";
import {
  type CatalogLanguage,
  localizeCatalog,
  type LocalizedCatalog,
} from "@/shared/domain/discipline-catalog";
import { localizeCatalogSamples } from "@/shared/domain/discipline-catalog/samples";

// Read side of the public catalog; selection and localization live in domain/.
@Injectable()
export class CatalogService {
  getCatalog(lng: CatalogLanguage): LocalizedCatalog {
    return localizeCatalog(lng);
  }

  getSamples(lng: CatalogLanguage): LocalizedCatalog {
    return localizeCatalogSamples(lng);
  }
}
