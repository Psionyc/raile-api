import { connect } from "mongoose";
import { MONGODB_URI } from "./config";

export const db = await connect(MONGODB_URI);
