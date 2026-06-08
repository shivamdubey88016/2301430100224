import { Log } from "../utils/logger.js";

export const getProducts = async (
  req,
  res
) => {
  try {
    await Log(
      "backend",
      "info",
      "controller",
      "Fetching products"
    );

    const products = [
      {
        id: 1,
        name: "Laptop"
      },
      {
        id: 2,
        name: "Phone"
      }
    ];

    await Log(
      "backend",
      "info",
      "service",
      "Products fetched successfully"
    );

    res.status(200).json(products);
  } catch (error) {
    await Log(
      "backend",
      "error",
      "controller",
      error.message
    );

    res.status(500).json({
      message: "Server Error"
    });
  }
};