import { registerWorkflows } from "@lovable.dev/workflows-sdk";
import { publicationWorkflow } from "./publication";

export default registerWorkflows({ workflows: [publicationWorkflow] });