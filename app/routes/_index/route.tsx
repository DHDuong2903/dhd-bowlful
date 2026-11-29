import type { ActionFunctionArgs, LoaderFunctionArgs } from "react-router";
import { redirect, Form, useActionData, useLoaderData } from "react-router";

import { login } from "../../shopify.server";
import { loginErrorMessage } from "./error.server";

import styles from "./styles.module.css";

export const loader = async ({ request }: LoaderFunctionArgs) => {
  const url = new URL(request.url);

  if (url.searchParams.get("shop")) {
    throw redirect(`/app?${url.searchParams.toString()}`);
  }

  return { showForm: Boolean(login) };
};

export const action = async ({ request }: ActionFunctionArgs) => {
  const errors = loginErrorMessage(await login(request));

  return { errors };
};

  export default function Index() {
    const { showForm } = useLoaderData<typeof loader>();
    const actionData = useActionData<typeof action>();
    const errors = actionData?.errors;

    return (
      <div className={styles.index}>
        <div className={styles.content}>
          <h1 className={styles.heading}>dhd-bowlful</h1>
          <p className={styles.text}>
            A custom Shopify app built for dhd-bowlful.
          </p>
          {showForm && (
            <Form className={styles.form} method="post">
              <label className={styles.label}>
                <span>Shop domain</span>
                <input
                  className={styles.input}
                  type="text"
                  name="shop"
                  placeholder="my-shop-domain.myshopify.com"
                />
                {errors?.shop && <span>{errors.shop}</span>}
              </label>
              <button className={styles.button} type="submit">
                Log in
              </button>
            </Form>
          )}
        </div>
      </div>
    );
  }
