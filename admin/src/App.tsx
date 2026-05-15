
import { Admin, Resource } from 'react-admin';
import { dataProvider } from './dataProvider';
import { authProvider } from './authProvider';
import { UserList } from './users/UserList';
import { UserCreate } from './users/UserCreate';
import { UserEdit } from './users/UserEdit';
import { OrderList } from './orders/OrderList';
import { OrderEdit } from './orders/OrderEdit';

export default function App() {
    return (
        <Admin dataProvider={dataProvider} authProvider={authProvider}>
            <Resource
                name="users"
                list={UserList}
                create={UserCreate}
                edit={UserEdit}
                options={{ label: 'Users' }}
            />
            <Resource
                name="orders"
                list={OrderList}
                edit={OrderEdit}
                options={{ label: 'Orders' }}
            />
        </Admin>
    );
}
