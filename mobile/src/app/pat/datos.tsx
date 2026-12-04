import { Redirect } from "expo-router";

/** Los datos informativos del formato se llenan ahora en «Mis datos». */
export default function EditPersonal() {
  return <Redirect href="/cuenta/perfil" />;
}
