import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import AdminPage from "@/app/admin/page";
import BookingPage from "@/app/booking/page";
import LoginPage from "@/app/login/page";

describe("Страницы разделов", () => {
  afterEach(cleanup);

  it("страница записи показывает заголовок", () => {
    render(<BookingPage />);

    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Запись на звонок");
  });

  it("страница админки показывает заголовок и профиль владельца", () => {
    render(<AdminPage />);

    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Админка");
  });

  it("страница входа предлагает ввести пароль", () => {
    render(<LoginPage />);

    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Вход");
    expect(screen.getByLabelText("Пароль")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Войти" })).toBeInTheDocument();
  });
});
