import { makeSecretProviderDefinitionRegistry } from "@h3tools/secret-provider-core/shared/definition";
import * as OnePassword from "@h3tools/secret-provider-onepassword/shared/definition";

export const builtInSecretProviderDefinitions = makeSecretProviderDefinitionRegistry([
  OnePassword.definition,
]);
