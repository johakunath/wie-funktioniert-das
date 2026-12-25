import type { Thing } from '../engine/types';
import aufzug from './aufzug';
import automotor from './automotor';
import bagger from './bagger';
import betonmischer from './betonmischer';
import dampflok from './dampflok';
import fahrradgang from './fahrradgang';
import klavier from './klavier';
import klospuelung from './klospuelung';
import kuehlschrank from './kuehlschrank';
import martinshorn from './martinshorn';
import muellauto from './muellauto';
import feuerwehrauto from './feuerwehrauto';
import pendeluhr from './pendeluhr';
import rakete from './rakete';
import reissverschluss from './reissverschluss';
import rolltreppe from './rolltreppe';
import schleuse from './schleuse';
import spieluhr from './spieluhr';
import staubsauger from './staubsauger';
import taschenlampe from './taschenlampe';
import toaster from './toaster';
import tuerschloss from './tuerschloss';
import uboot from './uboot';
import waschmaschine from './waschmaschine';
import windrad from './windrad';

/** The shelf, in order. A new thing is one folder plus one line here. */
export const THINGS: Thing[] = [bagger, klospuelung, tuerschloss, taschenlampe, fahrradgang, reissverschluss, aufzug, automotor, waschmaschine, rakete, martinshorn, staubsauger, kuehlschrank, pendeluhr, klavier, dampflok, betonmischer, muellauto, feuerwehrauto, uboot, rolltreppe, spieluhr, schleuse, windrad, toaster];
